# 智慧学习平台：开发约定

## 后端

Java 根包为 `com.nchu.learningplatform`，业务调用方向为 Controller → Service → Mapper。

| 目录 | 职责 | 示例 |
| --- | --- | --- |
| `controller/` | HTTP 参数绑定、身份及权限入口、响应状态和数据 | `UserController`、`AdminController` |
| `service/`、`service/impl/` | 业务规则、事务、外部服务调用与流程编排 | `CourseServiceImpl`、`AuthService`、`SupportService` |
| `mapper/` | MyBatis 数据访问接口 | `CourseMapper`、`OrderMapper` |
| `src/main/resources/mapper/` | 与 Mapper 配对的 SQL、字段映射 | `CourseMapper.xml`、`OrderMapper.xml` |
| `dto/`、`entity/` | 请求、响应及持久化数据结构 | `RegistrationForm`、`CourseOrder` |
| `config/`、`util/` | 框架配置、启动初始化、通用工具 | `DatabaseInitializer`、`FileUploadUtils` |

- 依赖通过构造器注入。Controller 不调用其他 Controller，不直接操作数据库。业务服务不决定 HTTP 状态。
- 现有接口按 `service/名称Service.java` 和 `service/impl/名称ServiceImpl.java` 配对。没有多实现需求的单一服务可以直接使用 `@Service` 类。
- 会话由 `SessionService` 管理，按原有约定在 Authorization 请求头传令牌，重启后需重新登录。管理端统一从会话确定实际操作人，不能从表单读取管理员身份。
- 注册使用 `RegistrationForm` 接收多选项和头像。角色校验、验证码和头像保存由服务层处理。用户密码字段不参与 JSON 响应。
- “我的课程”调用链：`GET /api/users/me/courses` → `UserController.getUserCourses` → `CourseService.getEnrolledCourses` → `CourseMapper.findEnrolled`。一次查询选课关系、已发布章节数、已完成章节数、累计时长和最近学习时间。
- 业务 SQL 放在资源目录的 Mapper XML；初始化、升级和示例数据迁移脚本保留在 `src/main/resources/sql/`。编写迁移时保留用户编辑过的数据。

## 前端

静态资源根目录为 `src/main/resources/static/`。页面路径保持不变，不需要单独启动前端构建服务。

| 页面 | 外联资源 |
| --- | --- |
| `index.html`、`learning-path.html` | 公共样式 `css/style.css`、公共脚本 `js/script.js` |
| `login.html` | `css/login.css`、`js/login.js` |
| `register.html`、`forgot-password.html` | 共享 `css/register.css`，分别使用 `js/register.js`、`js/forgot-password.js` |
| `main.html` | `css/main.css`、`css/learning-tools.css`、`js/main-app.js`、`js/learning-tools.js` |
| `admin.html` | `css/admin.css`、`js/admin.js` |
| `chapters.html`、`classroom.html` | 共用 `css/chapters.css`、`js/chapter-api.js`，分别使用 `js/chapters.js`、`js/classroom.js` |

保留 Vue 声明式模板、条件渲染、事件方法绑定和插值。不要在 HTML 写脚本、样式块、style 属性、原生事件处理器或多语句表达式。状态样式用 class 切换。公共工具先加载，页面脚本最后加载；主界面先加载学习工具模块，再创建 Vue 实例。文字兼容映射见 `js/platform-text.js`。

## 课程与进度

- 管理员从“课程管理 → 章节管理”维护目录，学员从“我的课程 → 开始学习 / 继续学习”进入课堂。两端使用同一课程编号和稳定的章节编号，保留原课程封面。
- 首次升级前备份 MySQL 数据库。`DatabaseInitializer` 先执行建表和升级脚本，随后 `ChapterImportService` 将旧版 `course_outline` 转为 `course_chapter`。有内容的章节发布，仅有标题的保存为草稿。`chapter_import` 记录已导入的课程，重启不会覆盖人工编辑或恢复已删除章节。
- `lessons/notes.json` 为 Java 基础入门和前端开发实战提供示例讲义，按课程名、章节名在首次迁移时匹配。其他课程沿用原有学习清单。讲义支持纯文本和三反引号代码块，不执行 HTML。视频需提供浏览器可播放的直链，课件在新窗口打开，发布时讲义、视频、课件至少有一项。外链资源的访问权限由资源服务器控制。
- 接口前缀为 `/api/courses/{courseId}`。`GET /outline` 仅返回已发布章节编号和标题；`/chapters` 下的目录维护需要管理员权限。调序在事务内锁定课程，不更换章节编号。改为草稿会保留学习记录，删除章节会级联删除其进度。
- `GET /classroom` 和 `POST /chapters/{id}/progress` 限已加入课程的学员使用。进度按用户和章节唯一，保存时复核选课、课程归属和发布状态。进入课堂默认恢复最近学习章节、阅读百分比和视频秒数；完成或撤销由学员主动操作，自动保存不修改完成状态。
- 有学习活动时每 15 秒保存，切章、暂停视频和离开页面时也尝试保存。页面隐藏时不计时；未播放视频且两分钟无操作时暂停计时。单次增量上限为 60 秒，时长仅作学习参考，不作为签到、考核或掌握度依据。课程进度为已完成的已发布章节占全部已发布章节的比例。

## 维护

- 使用 JDK 17、Maven、MySQL。按 `application.yml` 中的环境变量配置独立开发数据库。不要把本机密钥、密码或生成文件写进源码。
- 使用 UTF-8 和四空格缩进，配置文件按 `.editorconfig`。注释优先解释业务边界、兼容原因和事务约束。
- 开发运行：`mvn spring-boot:run`。默认入口为 `http://localhost:8080/index.html`。使用 JAR 启动时，修改静态资源也需要重新打包。
- 后续验证可在独立测试库运行 `mvn test`。结构约束见 `ProjectStructureTest`，管理权限见 `AdminControllerTest`，注册登录见 `AuthControllerTest`。
