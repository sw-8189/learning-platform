package com.nchu.learningplatform.config;

import java.nio.charset.StandardCharsets;
import java.sql.DriverManager;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.support.EncodedResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.stereotype.Component;

@Component
@org.springframework.core.annotation.Order(0)
public class DatabaseInitializer implements CommandLineRunner {

    @Value("${spring.datasource.url}")
    private String url;

    @Value("${spring.datasource.username}")
    private String username;

    @Value("${spring.datasource.password}")
    private String password;

    @Override
    public void run(String... args) throws Exception {
        if (!url.startsWith("jdbc:mysql:")) return;
        String jdbc = url + (url.contains("?") ? "&" : "?") + "createDatabaseIfNotExist=true";
        try (var conn = DriverManager.getConnection(jdbc, username, password)) {
            // Never replay demo accounts or purchases against an existing installation.
            boolean empty;
            try (var tables = conn.getMetaData().getTables(conn.getCatalog(), null, "%", new String[] { "TABLE" })) {
                empty = !tables.next();
            }
            if (empty) {
                String schema = new ClassPathResource("sql/schema-learning-platform.sql").getContentAsString(
                    StandardCharsets.UTF_8
                );
                // The standalone script also selects its own database. Keep the configured catalog here.
                String tables = schema.substring(schema.indexOf("CREATE TABLE IF NOT EXISTS user ("));
                ScriptUtils.executeSqlScript(
                    conn,
                    new EncodedResource(
                        new ByteArrayResource(tables.getBytes(StandardCharsets.UTF_8)),
                        StandardCharsets.UTF_8
                    )
                );
            } else {
                try (
                    var stmt = conn.createStatement();
                    var rs = stmt.executeQuery(
                        "SELECT 1 FROM course WHERE id <= 44 AND title REGEXP '^[ -~]+$' LIMIT 1"
                    )
                ) {
                    if (rs.next()) {
                        ScriptUtils.executeSqlScript(
                            conn,
                            new EncodedResource(new ClassPathResource("sql/localize-demo.sql"), StandardCharsets.UTF_8)
                        );
                    }
                }
            }
            ScriptUtils.executeSqlScript(conn, new ClassPathResource("sql/upgrade.sql"));
        }
    }
}
