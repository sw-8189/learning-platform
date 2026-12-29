package com.nchu.learningplatform;

import java.awt.Desktop;
import java.net.URI;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@MapperScan("com.nchu.learningplatform.mapper")
public class LearningPlatformApplication {

    public static void main(String[] args) {
        var context = SpringApplication.run(LearningPlatformApplication.class, args);

        // 启动完成后尝试自动打开浏览器
        String port = context.getEnvironment().getProperty("local.server.port", "8080");
        String url = "http://localhost:" + port + "/index.html";
        try {
            if (Desktop.isDesktopSupported()) {
                Desktop.getDesktop().browse(new URI(url));
            } else {
                System.out.println("请在浏览器中打开：" + url);
            }
        } catch (Exception e) {
            System.out.println("请在浏览器中打开：" + url);
        }
    }
}
