/* Tranduil: which program started a coding agent's client, as Windows' code signature says
 * (Search's AgentIdentity, AgentTrust.swift). A ChromeWorker, so checking a signature on disk (it
 * reads the whole file) never holds up the window.
 *
 * The client is found by its connection: the loopback row in Windows' TCP table whose ends are its
 * port and Tranduil's names the process that owns it, while it is connected. Its parent is found by
 * the process list, and must have started before it, so a parent's number given to another process
 * since doesn't read as the parent. The parent's file is checked with WinVerifyTrust, without asking
 * the network about revocation (WTD_REVOKE_NONE, cached addresses only), and the organisation it was
 * signed by is read from its certificate. Then the chain is read again: the client still that
 * process, its parent the same one, started at the same moment. Anything else, and nothing is said.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

/* global ctypes */

const DWORD = ctypes.uint32_t;
const BOOL = ctypes.int32_t;
const HANDLE = ctypes.voidptr_t;

const FILETIME = new ctypes.StructType("FILETIME", [{ low: DWORD }, { high: DWORD }]);
const PROCESSENTRY32W = new ctypes.StructType("PROCESSENTRY32W", [
  { dwSize: DWORD }, { cntUsage: DWORD }, { th32ProcessID: DWORD }, { th32DefaultHeapID: ctypes.uintptr_t },
  { th32ModuleID: DWORD }, { cntThreads: DWORD }, { th32ParentProcessID: DWORD }, { pcPriClassBase: ctypes.int32_t },
  { dwFlags: DWORD }, { szExeFile: ctypes.char16_t.array(260) },
]);
const GUID = new ctypes.StructType("GUID", [
  { Data1: DWORD }, { Data2: ctypes.uint16_t }, { Data3: ctypes.uint16_t }, { Data4: ctypes.uint8_t.array(8) },
]);
const WINTRUST_FILE_INFO = new ctypes.StructType("WINTRUST_FILE_INFO", [
  { cbStruct: DWORD }, { pcwszFilePath: ctypes.char16_t.ptr }, { hFile: HANDLE }, { pgKnownSubject: GUID.ptr },
]);
const WINTRUST_DATA = new ctypes.StructType("WINTRUST_DATA", [
  { cbStruct: DWORD }, { pPolicyCallbackData: ctypes.voidptr_t }, { pSIPClientData: ctypes.voidptr_t },
  { dwUIChoice: DWORD }, { fdwRevocationChecks: DWORD }, { dwUnionChoice: DWORD },
  { pFile: WINTRUST_FILE_INFO.ptr }, { dwStateAction: DWORD }, { hWVTStateData: HANDLE },
  { pwszURLReference: ctypes.char16_t.ptr }, { dwProvFlags: DWORD }, { dwUIContext: DWORD },
  { pSignatureSettings: ctypes.voidptr_t },
]);
const CRYPT_PROVIDER_CERT = new ctypes.StructType("CRYPT_PROVIDER_CERT", [
  { cbStruct: DWORD }, { pCert: ctypes.voidptr_t },
]);

const AF_INET = 2;
const TCP_TABLE_OWNER_PID_CONNECTIONS = 4;
const TH32CS_SNAPPROCESS = 0x2;
const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
const WTD_UI_NONE = 2;
const WTD_REVOKE_NONE = 0;
const WTD_CHOICE_FILE = 1;
const WTD_STATEACTION_VERIFY = 1;
const WTD_STATEACTION_CLOSE = 2;
const WTD_REVOCATION_CHECK_NONE = 0x10;
const WTD_CACHE_ONLY_URL_RETRIEVAL = 0x1000;
const CERT_NAME_ATTR_TYPE = 3;
const LOOPBACK = 0x0100007f; // 127.0.0.1, as the table holds it.

let api = null;

function open() {
  if (api) {
    return api;
  }
  const iphlpapi = ctypes.open("iphlpapi.dll");
  const kernel32 = ctypes.open("kernel32.dll");
  const wintrust = ctypes.open("wintrust.dll");
  const crypt32 = ctypes.open("crypt32.dll");
  api = {
    GetExtendedTcpTable: iphlpapi.declare("GetExtendedTcpTable", ctypes.winapi_abi, DWORD,
      ctypes.voidptr_t, DWORD.ptr, BOOL, ctypes.uint32_t, ctypes.int32_t, ctypes.uint32_t),
    CreateToolhelp32Snapshot: kernel32.declare("CreateToolhelp32Snapshot", ctypes.winapi_abi, HANDLE, DWORD, DWORD),
    Process32FirstW: kernel32.declare("Process32FirstW", ctypes.winapi_abi, BOOL, HANDLE, PROCESSENTRY32W.ptr),
    Process32NextW: kernel32.declare("Process32NextW", ctypes.winapi_abi, BOOL, HANDLE, PROCESSENTRY32W.ptr),
    CloseHandle: kernel32.declare("CloseHandle", ctypes.winapi_abi, BOOL, HANDLE),
    OpenProcess: kernel32.declare("OpenProcess", ctypes.winapi_abi, HANDLE, DWORD, BOOL, DWORD),
    GetProcessTimes: kernel32.declare("GetProcessTimes", ctypes.winapi_abi, BOOL, HANDLE,
      FILETIME.ptr, FILETIME.ptr, FILETIME.ptr, FILETIME.ptr),
    QueryFullProcessImageNameW: kernel32.declare("QueryFullProcessImageNameW", ctypes.winapi_abi, BOOL, HANDLE, DWORD,
      ctypes.char16_t.ptr, DWORD.ptr),
    WinVerifyTrust: wintrust.declare("WinVerifyTrust", ctypes.winapi_abi, ctypes.int32_t, ctypes.voidptr_t, GUID.ptr,
      ctypes.voidptr_t),
    WTHelperProvDataFromStateData: wintrust.declare("WTHelperProvDataFromStateData", ctypes.winapi_abi,
      ctypes.voidptr_t, HANDLE),
    WTHelperGetProvSignerFromChain: wintrust.declare("WTHelperGetProvSignerFromChain", ctypes.winapi_abi,
      ctypes.voidptr_t, ctypes.voidptr_t, DWORD, BOOL, DWORD),
    WTHelperGetProvCertFromChain: wintrust.declare("WTHelperGetProvCertFromChain", ctypes.winapi_abi,
      CRYPT_PROVIDER_CERT.ptr, ctypes.voidptr_t, DWORD),
    CertGetNameStringW: crypt32.declare("CertGetNameStringW", ctypes.winapi_abi, DWORD, ctypes.voidptr_t, DWORD, DWORD,
      ctypes.voidptr_t, ctypes.char16_t.ptr, DWORD),
  };
  return api;
}

function port(value) {
  return ((value & 0xff) << 8) | ((value >> 8) & 0xff);
}

/** The process that owns the loopback connection from `clientPort` to `serverPort`. */
function owner(clientPort, serverPort) {
  const { GetExtendedTcpTable } = open();
  const size = DWORD(0);
  GetExtendedTcpTable(null, size.address(), 0, AF_INET, TCP_TABLE_OWNER_PID_CONNECTIONS, 0);
  for (let tries = 0; tries < 3; tries++) {
    const words = Math.ceil(size.value / 4) + 64;
    const buffer = DWORD.array(words)();
    size.value = words * 4;
    if (GetExtendedTcpTable(buffer.address(), size.address(), 0, AF_INET, TCP_TABLE_OWNER_PID_CONNECTIONS, 0) != 0) {
      continue;
    }
    const rows = buffer[0];
    for (let i = 0; i < rows; i++) {
      // MIB_TCPROW_OWNER_PID: state, local address, local port, remote address, remote port, owner.
      const at = 1 + i * 6;
      if (buffer[at + 1] == LOOPBACK && port(buffer[at + 2]) == clientPort &&
          buffer[at + 3] == LOOPBACK && port(buffer[at + 4]) == serverPort) {
        return buffer[at + 5];
      }
    }
    return 0;
  }
  return 0;
}

/** Every process's parent, by number. */
function parents() {
  const { CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, CloseHandle } = open();
  const snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
  const out = new Map();
  if (String(ctypes.cast(snapshot, ctypes.intptr_t).value) == "-1") {
    return out;
  }
  try {
    const entry = new PROCESSENTRY32W();
    entry.dwSize = PROCESSENTRY32W.size;
    for (let more = Process32FirstW(snapshot, entry.address()); more; more = Process32NextW(snapshot, entry.address())) {
      out.set(entry.th32ProcessID, entry.th32ParentProcessID);
    }
  } finally {
    CloseHandle(snapshot);
  }
  return out;
}

/** When a process started (100 ns since 1601, as a string to keep every digit), and its file. */
function about(pid) {
  const { OpenProcess, GetProcessTimes, QueryFullProcessImageNameW, CloseHandle } = open();
  const handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
  if (handle.isNull()) {
    return null;
  }
  try {
    const created = new FILETIME();
    const exited = new FILETIME();
    const kernel = new FILETIME();
    const user = new FILETIME();
    if (!GetProcessTimes(handle, created.address(), exited.address(), kernel.address(), user.address())) {
      return null;
    }
    const buffer = ctypes.char16_t.array(32768)();
    const length = DWORD(32768);
    const path = QueryFullProcessImageNameW(handle, 0, buffer.addressOfElement(0), length.address())
      ? buffer.readString().slice(0, length.value) : "";
    return { started: BigInt(created.high) * 4294967296n + BigInt(created.low), path };
  } finally {
    CloseHandle(handle);
  }
}

/** Whether a file's Authenticode signature is valid, and the organisation its signer's certificate names. */
function signature(path) {
  const { WinVerifyTrust, WTHelperProvDataFromStateData, WTHelperGetProvSignerFromChain,
    WTHelperGetProvCertFromChain, CertGetNameStringW } = open();
  // WINTRUST_ACTION_GENERIC_VERIFY_V2: {00AAC56B-CD44-11d0-8CC2-00C04FC295EE}.
  const action = new GUID(0x00aac56b, 0xcd44, 0x11d0,
    ctypes.uint8_t.array(8)([0x8c, 0xc2, 0x00, 0xc0, 0x4f, 0xc2, 0x95, 0xee]));
  const wide = ctypes.char16_t.array()(path);
  const file = new WINTRUST_FILE_INFO(WINTRUST_FILE_INFO.size, wide.addressOfElement(0), null, null);
  const data = new WINTRUST_DATA();
  data.cbStruct = WINTRUST_DATA.size;
  data.dwUIChoice = WTD_UI_NONE;
  data.fdwRevocationChecks = WTD_REVOKE_NONE;
  data.dwUnionChoice = WTD_CHOICE_FILE;
  data.pFile = file.address();
  data.dwStateAction = WTD_STATEACTION_VERIFY;
  data.dwProvFlags = WTD_REVOCATION_CHECK_NONE | WTD_CACHE_ONLY_URL_RETRIEVAL;
  const result = WinVerifyTrust(null, action.address(), data.address());
  let signer = "";
  try {
    if (result == 0) {
      const provider = WTHelperProvDataFromStateData(data.hWVTStateData);
      const sgnr = provider.isNull() ? null : WTHelperGetProvSignerFromChain(provider, 0, 0, 0);
      const cert = sgnr && !sgnr.isNull() ? WTHelperGetProvCertFromChain(sgnr, 0) : null;
      if (cert && !cert.isNull() && !cert.contents.pCert.isNull()) {
        const oid = ctypes.char.array()("2.5.4.10"); // the organisation
        const name = ctypes.char16_t.array(512)();
        if (CertGetNameStringW(cert.contents.pCert, CERT_NAME_ATTR_TYPE, 0, oid.address(), name.addressOfElement(0), 512) > 1) {
          signer = name.readString();
        }
      }
    }
  } finally {
    data.dwStateAction = WTD_STATEACTION_CLOSE;
    WinVerifyTrust(null, action.address(), data.address());
  }
  return { signed: result == 0 && !!signer, signer };
}

/** The program that started the client at the other end of `clientPort`, or null when the chain can't be
 * read, or changed while it was being read. */
function examine(clientPort, serverPort) {
  const client = owner(clientPort, serverPort);
  if (!client) {
    return { launcher: null, why: "its connection wasn't found" };
  }
  const parent = parents().get(client);
  const clientBefore = about(client);
  const parentBefore = parent > 4 ? about(parent) : null;
  // A parent that started after its child is a number given to someone else since.
  if (!clientBefore || !parentBefore || !parentBefore.path || parentBefore.started > clientBefore.started) {
    return { launcher: null, why: "the program that started it is gone" };
  }
  const { signed, signer } = signature(parentBefore.path);
  // The same chain afterwards.
  const parentAfter = about(parent);
  if (owner(clientPort, serverPort) != client || parents().get(client) != parent || !parentAfter ||
      parentAfter.started != parentBefore.started || parentAfter.path != parentBefore.path) {
    return { launcher: null, why: "the program that started it changed while it was being checked" };
  }
  return { launcher: { path: parentBefore.path, signed, signer } };
}

self.onmessage = event => {
  const { id, clientPort, serverPort } = event.data ?? {};
  let answer;
  try {
    answer = examine(Number(clientPort), Number(serverPort));
  } catch (e) {
    answer = { launcher: null, why: String(e?.message ?? e) };
  }
  self.postMessage({ id, ...answer });
};
