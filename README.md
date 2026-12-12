# Gui-evaluation-materials

GUI 智能体测评方向的调研材料（CCF-A 论文清点 156 条 + 两份报告）。

## 📖 在线阅读（点开即看，无需下载）

| 文档 | 内容 | 链接 |
| --- | --- | --- |
| **Agent 靶场：研究现状与空白不足** | 九类工作、环境谱系、测试维度、空白矩阵、研究结论 | [打开](Paper-research/Agent靶场_研究现状与空白不足.md) |
| **CCF-A Agent 靶场调研报告（详版）** | 五种形态、六个英文落点、环境谱系、14 维指标、载体分论、方向与路线 | [打开](Paper-research/CCF-A_Agent靶场_调研报告_详版.md) |
| **参考文献清单（156 条）** | 论文标题/venue/年份/载体/形态/检查项，可用 GitHub 表格视图筛选 | [打开](Paper-research/参考文献.csv) |
| **分布统计** | 按年份、会场族、载体、形态的篇数分布 | [打开](Paper-research/参考文献_分布统计.csv) |

## 📦 关于 Word / Excel 原件

仓库最新版本只保留 `.md` / `.csv`（便于直接阅读与 diff）。原始 docx / xlsx 仍完整保存在历史提交 **c4bb343** 中，需要时用以下任一方式取回：

```bash
# 取回全部原件到本地（不改变当前分支）
git checkout c4bb343 -- "Paper-research/Agent靶场_研究现状与空白不足(1).docx" \
                        "Paper-research/CCF-A_Agent靶场_调研报告_详版.docx" \
                        "Paper-research/参考文献(1).xlsx"

# 或直接在网页上查看/下载
# https://github.com/pereyraregina705-svg/Gui-evaluation-materials/tree/c4bb343/Paper-research
```

## 说明

- `.md` / `.csv` 由原件自动转换，保留标题、表格与文字；配色、分页等版式仅在原件中保留。
- CSV 用 UTF-8 编码，GitHub 会渲染为可筛选表格；用 Excel 打开时如遇乱码，请选择“数据 → 从文本/CSV → UTF-8”。

## 一句话结论

这个领域不缺靶场，缺的是“靶场自己可不可信”与“可信和高效能不能一起评”；真机手机与系统级内置助手的测评仍是空白。