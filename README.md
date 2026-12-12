# Gui-evaluation-materials

GUI 智能体测评方向的调研材料（CCF-A 论文清点 156 条 + 两份报告）。

## 📖 在线阅读（点开即看，无需下载）

| 文档 | 内容 | 链接 |
| --- | --- | --- |
| **Agent 靶场：研究现状与空白不足** | 九类工作、环境谱系、测试维度、空白矩阵、研究结论 | [打开](Paper-research/Agent靶场_研究现状与空白不足.md) |
| **CCF-A Agent 靶场调研报告（详版）** | 五种形态、六个英文落点、环境谱系、14 维指标、载体分论、方向与路线 | [打开](Paper-research/CCF-A_Agent靶场_调研报告_详版.md) |
| **参考文献（按主题，可点击）** | 156 条按载体分组，标题即链接，一行一句结论 | [打开](Paper-research/参考文献_按主题.md) |
| **参考文献清单（156 条）** | 表格视图，可用 GitHub 的排序/筛选 | [打开](Paper-research/参考文献.csv) |
| **分布统计** | 按年份、会场族、载体、形态的篇数分布 | [打开](Paper-research/参考文献_分布统计.csv) |

## 📚 引用

- `Paper-research/references.bib` —— BibTeX，可直接导入 Zotero / EndNote / Overleaf。
- 作者由 arXiv / Crossref / USENIX 官网自动补全；**仅 P117（ComplexWorld）缺作者**，且其 venue 本身标注为待核实，引用前请人工确认。

## 📦 关于 Word / Excel 原件

仓库最新版本只保留 `.md` / `.csv`（便于直接阅读与 diff）。原始 docx / xlsx 仍完整保存在历史提交 **c4bb343** 中，需要时：

```bash
git checkout c4bb343 -- "Paper-research/Agent靶场_研究现状与空白不足(1).docx" \
                        "Paper-research/CCF-A_Agent靶场_调研报告_详版.docx" \
                        "Paper-research/参考文献(1).xlsx"
```

## 一句话结论

这个领域不缺靶场，缺的是“靶场自己可不可信”与“可信和高效能不能一起评”；真机手机与系统级内置助手的测评仍是空白。
