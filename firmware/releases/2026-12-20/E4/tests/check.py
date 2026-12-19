"""Offline E4 checks with GCC. No USB access."""
import ctypes as ct, subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[1]
h=root/'tests'
subprocess.run(['gcc','-std=c11','-O2','-Wall','-Wextra','-Werror','-shared','-Ifirmware/Core/Inc','firmware/Core/Src/e4.c','-o','tests/e4.dll'],cwd=root,check=True)
lib=ct.CDLL(str(h/'e4.dll'))
for name in ['Weight','Held','Range','Correction']:
    getattr(lib,'E4_'+name).restype=ct.c_float
lib.E4_HeldAt.restype=ct.c_uint32
lib.E4_Add.argtypes=[ct.c_uint32,ct.c_int32,ct.c_int32]
for ms0 in (0,2**32-1000):
    lib.E4_Reset()
    ms=ms0
    def hold(g,steps=62):
        global ms
        for i in range(steps):
            ms+=86
            lib.E4_Add(ms,round(-241.4*g),0)
    hold(0)
    assert lib.E4_Locked() and lib.E4_Held()==0
    hold(2600)
    assert lib.E4_Locked() and abs(lib.E4_Held()-2600)<.005
    hold(2500)
    assert abs(lib.E4_Held()-2497.6)<.005 and abs(lib.E4_Correction()+2.4)<.001
    stamp=lib.E4_HeldAt()
    hold(2501,10)
    assert lib.E4_HeldAt()==stamp and abs(lib.E4_Held()-2497.6)<.005 and abs(lib.E4_Weight()-2498.6)<.005
    hold(0)
    assert lib.E4_Correction()==0 and lib.E4_Held()==0
    hold(8601)
    assert not lib.E4_Locked() and lib.E4_Weight()>8600
    hold(10001)
    assert not lib.E4_Locked() and lib.E4_Weight()>10000
    hold(1000)
    ms+=600
    hold(1000,1)
    assert not lib.E4_Locked() and not lib.E4_Full()
    lib.E4_Reset()
    assert lib.E4_HeldAt()==0 and lib.E4_Weight()==0
print('PASS. First, increase, decrease, held vs live, zero, out-of-range, overload, gap, reset, tick wrap.')
