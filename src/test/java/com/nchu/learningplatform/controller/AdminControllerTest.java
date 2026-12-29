package com.nchu.learningplatform.controller;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.nchu.learningplatform.service.AdminService;
import com.nchu.learningplatform.service.SessionService;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class AdminControllerTest {

    @Test
    void onlyAuthenticatedAdminCanDeleteCourse() throws Exception {
        var sessions = new SessionService();
        var admin = mock(AdminService.class);
        var mvc = MockMvcBuilders.standaloneSetup(new AdminController(admin, sessions)).build();
        String url = "/api/admin/courses/42";
        mvc.perform(delete(url)).andExpect(status().isUnauthorized());
        mvc.perform(delete(url).header("Authorization", sessions.create(1L))).andExpect(status().isForbidden());
        verify(admin, never()).deleteCourse(anyLong(), anyLong());

        when(admin.isAdmin(2L)).thenReturn(true);
        mvc.perform(delete(url).header("Authorization", sessions.create(2L)).param("adminId", "9")).andExpect(
            status().isOk()
        );
        verify(admin).deleteCourse(42L, 2L);
    }
}
