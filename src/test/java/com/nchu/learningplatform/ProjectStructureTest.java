package com.nchu.learningplatform;

import static org.junit.jupiter.api.Assertions.*;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

/** 检查源文件边界，避免新页面或接口回退到内联资源、跨层访问。 */
class ProjectStructureTest {

    private static final Path STATIC = Path.of("src/main/resources/static");
    private static final Path JAVA = Path.of("src/main/java/com/nchu/learningplatform");

    @Test
    void pagesUseExternalAssets() throws Exception {
        Pattern inline = Pattern.compile(
            "(?is)<style\\b|<script\\b(?![^>]*\\bsrc=)|\\s(?:on\\w+|:?style|v-bind:style)\\s*=|javascript:"
        );
        Pattern asset = Pattern.compile("(?i)<(?:link|script)\\b[^>]*?\\b(?:href|src)=\"(/[^\"?]+)\"");
        try (var files = Files.walk(STATIC)) {
            var pages = files.filter(p -> p.toString().endsWith(".html")).toList();
            assertFalse(pages.isEmpty());
            for (Path page : pages) {
                String html = Files.readString(page);
                assertFalse(inline.matcher(html).find(), page.toString());
                var references = asset.matcher(html);
                while (references.find()) {
                    String url = references.group(1);
                    if (url.endsWith(".js") || url.endsWith(".css")) {
                        assertTrue(url.startsWith(url.endsWith(".js") ? "/js/" : "/css/"), url);
                        assertTrue(Files.isRegularFile(STATIC.resolve(url.substring(1))), url);
                    }
                }
            }
        }
    }

    @Test
    void dependenciesFlowFromControllerThroughServiceToMapper() throws Exception {
        checkLayer(
            "controller",
            "\\.mapper\\.|\\b\\w+Mapper\\b|\\b\\w+Controller\\s+\\w+|JdbcTemplate|java\\.sql\\.|\\.transferTo\\("
        );
        checkLayer(
            "service",
            "\\.controller\\.|JdbcTemplate|java\\.sql\\.|org\\.springframework\\.http\\.|ResponseStatusException"
        );
        checkLayer("mapper", "\\.controller\\.|\\.service\\.");
    }

    private void checkLayer(String name, String disallowed) throws Exception {
        Pattern pattern = Pattern.compile(disallowed);
        try (var stream = Files.walk(JAVA.resolve(name))) {
            for (Path file : stream.filter(p -> p.toString().endsWith(".java")).toList()) {
                var lines = Files.readAllLines(file);
                for (String line : lines) {
                    if (!line.stripLeading().startsWith("//")) assertFalse(
                        pattern.matcher(line).find(),
                        file + ": " + line
                    );
                }
            }
        }
    }
}
