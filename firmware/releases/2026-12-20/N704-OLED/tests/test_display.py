"""Host checks for the standalone E4-CHECK build. No serial I/O."""
import ctypes as ct
from itertools import product
from pathlib import Path
import subprocess
import tempfile

root = Path(__file__).resolve().parents[1]
core = root / 'firmware/Core'


def build(tmp):
    output = Path(tmp) / 'display.dll'
    subprocess.run(['gcc', '-std=c11', '-Wall', '-Wextra', '-Werror', '-O2',
                    '-shared', '-I', str(core / 'Inc'), str(root / 'tests/probe.c'),
                    *[str(core / 'Src' / s) for s in ('check_display.c', 'e4.c', 'fonts.c')],
                    '-o', str(output), '-lm'], check=True)
    lib = ct.CDLL(str(output))
    lib.probe.argtypes = [ct.c_float, ct.c_float, ct.c_uint]
    lib.E4_Add.argtypes = [ct.c_uint32, ct.c_int32, ct.c_int32]
    for fn in (lib.E4_Weight, lib.E4_Held, lib.E4_Range):
        fn.restype = ct.c_float
    lib.E4_Locked.restype = lib.E4_Full.restype = ct.c_uint8
    lib.E4_HeldAt.restype = ct.c_uint32
    lib.UI_Init()
    return lib


def check(lib):
    def expect(g, expected, pp=0.8, flags=4):
        actual = lib.probe(g, pp, flags)
        assert actual == expected, (g, pp, flags, expected, actual)

    tare, gap, locked = 1, 2, 4
    blank, outside, overload = -2**31, 2**31-1, 2**31-2
    kit = [100, 500, 1000, 1000, 1000, 5000]
    targets = sorted({sum(m*b for m, b in zip(kit, bits)) for bits in product((0, 1), repeat=6)} - {0})
    assert len(targets) == 31
    for t in targets:
        lib.UI_Init()
        expect(t, t)
        if t < 6000:
            for d in (-25, -19, 19, 25):
                expect(t+d, t)
            expect(8, 0)
            expect(-6, 0)
        else:
            for d, r in [(-60, -10), (-50, -10), (-26, -10), (-18, -5),
                         (-7, -5), (-1, 0), (8, 5), (24, 10), (30, 10)]:
                if t+d <= 8600:
                    expect(t+d, t if t == 6000 else t+r)
            expect(18, 10)
            expect(8, 5)
            expect(1, 0)
    print('PASS: 31 kit loads, low/high bounds, signed deviations, unloading.')

    lib.UI_Init()
    expect(5993.4, 6000, 1.0, 0)
    expect(5995, 6000)
    for dg in range(59400, 60301):
        expect(dg / 10, 6000)
    expect(8, 5)
    expect(6093, 6095)
    expect(5995, 6000)
    expect(14, 10)
    print('PASS: 5940.0..6030.0 -> 6000 g, 901 input values. High-load recovery and 6100 g unchanged.')

    lib.UI_Init()
    expect(8, 10)  # No recognized load yet.
    expect(2581, 2580, 180, 0)
    expect(2581, 2580, 2.5, 0)
    expect(2581, 2600, 2.49, 0)
    expect(2581, 2600, 3.0, 0)
    expect(6, 0, 1.1, 0)
    expect(8450, 8490)
    expect(4995, 5000)
    expect(14, 10)
    expect(0, 0)
    expect(5585, 5600)
    expect(14, 0)
    for g, normal in [(2550, 2550), (3998, 4000), (605, 600), (6035, 6035),
                      (8535, 8535), (71, 70), (21, 20), (-90, -90)]:
        expect(g, normal)
    for g, state, expected in [(0, tare, blank), (0, gap, blank),
                               (8601, 0, outside), (10001, 0, overload)]:
        expect(7974, 7990)
        expect(g, expected, 0, state)
        expect(14, 15, 1, locked)
    print('PASS: USB mirror matches the OLED line on every draw.')
    print('PASS: centred OLED status without E4 label, early acquisition, staged unload, off-grid, TARE, gap, E4 limit and overload.')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        lib = build(tmp)
        try:
            check(lib)
        finally:
            import _ctypes
            _ctypes.FreeLibrary(lib._handle)
