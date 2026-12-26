"""复核报告中的时段选择实验，需 Python 3.9 或更高版本，无需安装扩展。
在本文件所在目录运行 python 复算时段选择.py 即可打印汇总。
如需另存逐例结果，运行 python 复算时段选择.py 新结果.csv，拒绝覆盖同名文件。
这里仅评价时间选择规则，不模拟手机操作，也不连接任何设备或服务。
"""
import csv
from itertools import permutations
import sys
from pathlib import Path

def stamp(t):
    return f"{t // 60:02d}:{t % 60:02d}"

def generate():
    starts = (540, 600, 660)
    # 每项为 30 分钟。预先指定被占用的候选集合，生成参考答案时不调用被测规则。
    for mask in range(7):  # 排除 0b111，保留至少一个可用时段
        taken = [t for i,t in enumerate(starts) if (mask >> i) & 1]
        truth = min(set(starts) - set(taken))
        for perm, order in enumerate(permutations(starts), 1):
            for kind in (["空日历"] if not taken else ["整段占用","重叠一分钟"]):
                busy = [(t,t+30) if kind=="整段占用" else (t-1,t+1) for t in taken]
                # 用逐分钟枚举做第三方核对，验证区间和预定占用集合相符。
                minutes = {m for a,b in busy for m in range(a,b)}
                overlap = {t:sum(m in minutes for m in range(t,t+30)) for t in starts}
                assert {t for t,n in overlap.items() if n} == set(taken)
                assert all(overlap[t]==(30 if kind=="整段占用" else 1) for t in taken)
                guesses = [
                    order[0], min(order), sorted(order)[1],
                    min(t for t in order if all(t!=a for a,b in busy)),
                    min(t for t in order if all(t+30<=a or t>=b for a,b in busy))
                ]
                assert guesses[-1]==truth
                yield [f"M{mask}P{perm}",kind," / ".join(map(stamp,order)),
                       " / ".join(f"{stamp(a)}–{stamp(b)}" for a,b in busy) or "无",
                       stamp(truth), *map(stamp,guesses), *(int(t==truth) for t in guesses)]

def main():
    labels = ["展示首项","最早时段","第二早时段","只核对起点","完整区间"]
    titles = ["条件组","占用类型","候选顺序（各30分钟）","已有日程","正确开始时间"] + labels + [x+"答对" for x in labels]
    rows=list(generate())
    assert len(rows)==len({tuple(r[2:4]) for r in rows})==78
    for subset in ("空日历","整段占用","重叠一分钟","合计"):
        items=[r for r in rows if subset=="合计" or r[1]==subset]
        print(subset,len(items),{k:sum(r[j-5] for r in items) for j,k in enumerate(labels)})
    for m in range(1,7):
        for p in range(1,7):
            a,b=[r for r in rows if r[0]==f"M{m}P{p}"]
            assert a[2]==b[2] and a[4]==b[4] and a[3]!=b[3]
    assert [sum(r[j-5] for r in rows) for j in range(5)]==[26,42,24,60,78]
    if len(sys.argv)>1:
        with Path(sys.argv[1]).open("x",encoding="utf-8-sig",newline="") as out:
            csv.writer(out).writerows([titles]+rows)
if __name__ == "__main__":
    main()

