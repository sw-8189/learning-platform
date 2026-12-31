package com.nchu.learningplatform.service;

import java.util.Arrays;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;
import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class ResearchAccess {
    private final Environment environment;
    private final AdminService admins;
    @Value("${app.research.trial-users:}") private String users;

    public boolean enabled() {
        return environment.acceptsProfiles(Profiles.of("research"));
    }

    public boolean participant(long user) {
        return enabled() && Arrays.stream(users.split(",")).map(String::strip)
            .anyMatch(Long.toString(user)::equals) && !admins.isAdmin(user);
    }

    public void requireParticipant(long user) {
        if (!participant(user)) throw new SecurityException("仅限指定体验账号参加");
    }
}
