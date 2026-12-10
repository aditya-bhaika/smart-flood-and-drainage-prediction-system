"""Remember recent results so repeat requests don't wait on outside services."""
import copy
import functools
import time


def cached(seconds: int):
    def wrap(fn):
        saved = {}

        @functools.wraps(fn)
        def inner(*args):
            hit = saved.get(args)
            if not hit or time.time() - hit[0] > seconds:
                value = fn(*args)  # errors are not cached
                if len(saved) > 200:
                    saved.clear()
                hit = saved[args] = (time.time(), value)
            return copy.deepcopy(hit[1])  # callers may change what they get
        return inner
    return wrap
