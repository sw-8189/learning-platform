package com.nchu.learningplatform;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = "spring.datasource.url=jdbc:mysql://localhost:3306/learning_platform_test")
@org.springframework.test.context.bean.override.mockito.MockitoBean(
    types = com.nchu.learningplatform.config.DatabaseInitializer.class
)
class LearningPlatformApplicationTests {

    @Test
    void contextLoads() {}
}
