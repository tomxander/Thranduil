"""What Tranduil's edits to Zen raise when Zen's text isn't where they expect it.

Every edit Tranduil makes to Zen's files (zapply.py, zbrand.py) must find Zen's exact text the
expected number of times. When Zen changes and an edit can't, it stops with this error instead of
building something half-edited.
"""


class FieldNotFound(ValueError):
    """Zen's text wasn't found the expected number of times: Zen may have moved it."""
