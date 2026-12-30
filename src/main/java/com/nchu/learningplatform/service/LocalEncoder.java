package com.nchu.learningplatform.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class LocalEncoder {

    static final String VERSION = "bge-small-zh-v1.5:7999e1d3:cls-window-v1";
    private final ObjectMapper json;
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Value("${app.knowledge.python:python}")
    private String python;
    private Process worker;
    private BufferedReader output;
    private BufferedWriter input;
    private long retryAfter;

    synchronized float[][] encode(List<String> texts) {
        if (System.currentTimeMillis() < retryAfter) throw new IllegalStateException("本地编码器未就绪");
        try {
            if (worker == null || !worker.isAlive()) {
                // Avoid platform-specific quoting of the bundled script in a Windows command line.
                String program;
                try (var resource = new ClassPathResource("knowledge/encode.py").getInputStream()) {
                    program = Base64.getEncoder().encodeToString(resource.readAllBytes());
                }
                var builder = new ProcessBuilder(python, "-X", "utf8", "-u", "-c",
                    "import base64;exec(base64.b64decode('" + program + "'))");
                builder.environment().keySet().removeIf(name ->
                    name.matches("(?i).*(PASSWORD|TOKEN|SECRET|PRIVATE_KEY|API_KEY|MYSQL_PWD).*"));
                builder.environment().put("HF_HUB_OFFLINE", "1");
                builder.environment().put("USE_TF", "0");
                builder.redirectError(ProcessBuilder.Redirect.INHERIT);
                worker = builder.start();
                output = worker.inputReader(StandardCharsets.UTF_8);
                input = worker.outputWriter(StandardCharsets.UTF_8);
            }
            var in = input;
            var out = output;
            return io.submit(() -> {
                in.write(json.writeValueAsString(texts));
                in.newLine();
                in.flush();
                float[][] vectors = json.readValue(out.readLine(), float[][].class);
                if (vectors.length != texts.size()) throw new IOException();
                for (var v : vectors) if (v.length != 512) throw new IOException();
                return vectors;
            }).get(90, TimeUnit.SECONDS);
        } catch (Exception e) {
            if (worker != null) worker.destroyForcibly();
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            retryAfter = System.currentTimeMillis() + 5000;
            throw new IllegalStateException("本地编码失败，请检查 Python 环境和模型缓存");
        }
    }

    @PreDestroy
    synchronized void stop() {
        if (worker != null) worker.destroyForcibly();
        io.shutdownNow();
    }
}
