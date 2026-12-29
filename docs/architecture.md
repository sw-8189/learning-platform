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
- “我的课程”调用链：`GET /api/users/me/courses` → `UserController.getUserCourses` → `CourseService.getEnrolledCourses` → `CourseMapper.findEnrolled`。课程和选课关系一次关联查询。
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

保留 Vue 声明式模板、条件渲染、事件方法绑定和插值。不要在 HTML 写脚本、样式块、style 属性、原生事件处理器或多语句表达式。状态样式用 class 切换。公共工具先加载，页面脚本最后加载；主界面先加载学习工具模块，再创建 Vue 实例。文字兼容映射见 `js/platform-text.js`。

## 维护

- 使用 JDK 17、Maven、MySQL。按 `application.yml` 中的环境变量配置独立开发数据库。不要把本机密钥、密码或生成文件写进源码。
- 使用 UTF-8 和四空格缩进，配置文件按 `.editorconfig`。注释优先解释业务边界、兼容原因和事务约束。
- 开发运行：`mvn spring-boot:run`。默认入口为 `http://localhost:8080/index.html`。使用 JAR 启动时，修改静态资源也需要重新打包。
- 后续验证可在独立测试库运行 `mvn test`。结构约束见 `ProjectStructureTest`，管理权限见 `AdminControllerTest`，注册登录见 `AuthControllerTest`。
