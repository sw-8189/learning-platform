# 阶段 2：本地讲义检索

只检索当前课程的已发布正文，不生成回答。课堂和章节管理使用随包附带的 Vue 2.6.14（见 static/js/vendor 下的 MIT 许可）。这两个页面不依赖外部 CDN；不是全站离线模式。

## 启动

沿用阶段 1 的 Java 17、MySQL 8 和备份恢复流程。先用隔离库验证。准备 Python 环境（本次 CPU 运行使用 torch 2.6.0、transformers 4.51.3），在**运行应用的同一用户**下预置以下模型。已有对应缓存则跳过下载。

```powershell
python -m pip install torch==2.6.0 transformers==4.51.3
python -c "from huggingface_hub import snapshot_download; snapshot_download('BAAI/bge-small-zh-v1.5', revision='7999e1d3359715c523056ef9478215996d62a620', allow_patterns=['*.json','vocab.txt','model.safetensors'])"
$env:APP_KNOWLEDGE_PYTHON = (Get-Command python.exe).Source
mvn -DskipTests package
java -jar target/learning-platform-0.0.1-SNAPSHOT.jar
```

默认通过 PATH 找 python。应用只读本地缓存，不下载模型。首次编码有冷启动延迟。Java 通过标准输入输出连接一个常驻 Python 子进程，单次调用限时 90 秒，异常后冷却 5 秒。无 HTTP 模型端口，不存原始问题。更换模型、分段或编码规则时同步更新 LocalEncoder.VERSION 和脚本中的模型版本，重新核对向量维度与阈值。

- 默认范围 `app.knowledge.courses=1,2,4,5,11`，请按目标库课程 ID 核实。启动在讲义升级后检查缺少有效索引的已发布章节，管理页查看每章版本、片段数、失败原因并重试。首次生成期间部分章节可能尚未可查。模型缺失时不影响阅读；修复环境后重建，换 Python 路径需重启。
- 关闭或在阶段 1 预检时传 `--app.knowledge.enabled=false`。停止自动建库，隐藏入口、禁止检索和重建；仍执行建表和编辑时的失效清理。回退应用可保留新增表，不修改旧表字段。回退期间编辑过的章节在恢复新版本时按版本和摘要重检。
- 课堂中已加入 Java 基础入门的学员输入“Map 适合什么使用场景”，打开“为什么用 Map 而不是 List？”；试“量子纠缠如何测量”检查无依据提示。后台章节管理可见索引状态。课程 FAQ 和客服不变。

## 数据与接口

两个 SQL 建库入口均包含 knowledge_chunk。章节主键、正文版本、段号、编码器版本联合唯一。source_anchor 是原文 UTF-16 从零开始的偏移，ordinal 从 1 开始。按二级标题切分，普通长段落组约 420 字后遇空行可分段，小节可短，代码围栏及相邻说明优先保持完整。超过 510 个词元时分窗计算 CLS 向量，求和后归一化为 512 维，按大端 float32 存储。标题采用查询时的当前值，不把目录位置当 ID。

章节保存事务清除过时片段，提交后同步生成，短事务锁定课程复核版本和摘要后整章写入。重复请求跳过有效章；调序不重建。删除课程、章节通过外键级联。失败状态在当前实例内记录，重启自动重试。每次检索和打开引用都验证当前会话、账号、选课、课程、发布状态、摘要、正文版本和编码版本。打开时若本页仍是旧稿会提示刷新。无结果不等于服务故障。

| 方法与路径（前缀 /api） | 用途 |
| --- | --- |
| GET /courses/{courseId}/knowledge | 仅返回功能开关 |
| POST /courses/{courseId}/chapters/{chapterId}/search | 请求体含 question（1 至 300 字）和可选 mode（keyword、vector、默认 hybrid）。从当前授权章节发起，在本课程中查找，最多 3 条；无依据为空数组。 |
| GET /courses/{courseId}/citations/{chunkId} | 返回已校验片段，含章节、标题、版本、段号、原文偏移和原文；失效返回 404。 |
| GET /admin/courses/{courseId}/knowledge | 管理员查看章节索引状态 |
| POST /admin/courses/{courseId}/knowledge/reindex | 管理员补建；可传查询参数 chapterId，仅重试指定章 |

除开关外均需 Authorization 会话。未登录 401，无权访问 403。无可检索索引或编码不可用 503。关键词模式可查已有有效片段。单机小库按课程加载，向量在 Java 进程内精确排序，不适合未经压测直接扩展至全站并发。

## 开发集 v1

中文双字词和英文标识符按查询覆盖率打分，标题匹配另加 25% 权重。归一向量用点积求余弦。首轮阈值 0.40 / 0.54，HTML 表单问题的第一条落到布局章节。调整为 0.45 / 0.56；两路各按排名 1/(10+名次) 累加，同分优先关键词顺序，低于最高融合分的 51% 不取，去空白后相同的片段只保留一个。上限为 3，兼顾示例、概念和解释；不保证每个词都对应独立答案。

在隔离样例库为 5 门课分别设置 COURSE_TOKEN_1、COURSE_TOKEN_2、COURSE_TOKEN_4、COURSE_TOKEN_5、COURSE_TOKEN_11 临时环境变量（每门使用有权限的会话），SERVER_PORT 默认为 8080。使用 Node 18+ 执行 `node scripts/compare-retrieval.cjs`。只读接口，检查原文位置、版本、重复和引用可打开性；脚本不打印令牌和正文。不要将令牌提交到仓库。

| 方式 | 首条命中预期章节 | 前三条命中预期章节 | 未覆盖返回空 |
| --- | ---: | ---: | ---: |
| 关键词 | 19/24 | 19/24 | 7/7 |
| 中文向量 | 21/24 | 21/24 | 7/7 |
| 融合 | 24/24 | 24/24 | 7/7 |

这是 5 门 24 章、119 条片段的开发检查。问题列于 scripts/retrieval-dev.json，参与过调参，且无依据题多为明显跨领域问题。章节命中不等于段落充分、答案正确或泛化有效。阶段 6 另设独立评测题，不能复用本组问题报告论文测试成绩。
