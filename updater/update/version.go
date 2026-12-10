package update

import (
	"fmt"
	"strconv"
	"strings"
)

func parse(v string) ([4]int, error) {
	var out [4]int
	parts := strings.Split(v, ".")
	if len(parts) != 4 {
		return out, fmt.Errorf("%q is not a 4-part version", v)
	}
	for i, p := range parts {
		n, err := strconv.Atoi(p)
		if err != nil || n < 0 {
			return out, fmt.Errorf("%q is not a 4-part version", v)
		}
		out[i] = n
	}
	return out, nil
}

// Newer reports whether offered is a higher version than installed.
func Newer(installed, offered string) (bool, error) {
	a, err := parse(installed)
	if err != nil {
		return false, err
	}
	b, err := parse(offered)
	if err != nil {
		return false, err
	}
	for i := range a {
		if a[i] != b[i] {
			return b[i] > a[i], nil
		}
	}
	return false, nil
}
