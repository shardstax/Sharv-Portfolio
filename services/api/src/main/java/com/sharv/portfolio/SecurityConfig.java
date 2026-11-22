package com.sharv.portfolio;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.http.HttpStatus;
@Configuration public class SecurityConfig {
 @Bean PasswordEncoder encoder(){return new BCryptPasswordEncoder(12);}
 @Bean UserDetailsService users(JdbcTemplate db){return email->db.query("SELECT email,password_hash,active FROM admin_user WHERE email = ?",(rs,n)->User.withUsername(rs.getString(1)).password(rs.getString(2)).disabled(!rs.getBoolean(3)).roles("OWNER").build(),email.toLowerCase(java.util.Locale.ROOT)).stream().findFirst().orElseThrow(()->new UsernameNotFoundException("Invalid credentials"));}
 @Bean SecurityFilterChain security(HttpSecurity http) throws Exception {return http.authorizeHttpRequests(a->a.requestMatchers("/api/v1/health","/api/v1/public/**","/api/v1/auth/csrf","/api/v1/auth/login").permitAll().anyRequest().hasRole("OWNER")).securityContext(c->c.securityContextRepository(new HttpSessionSecurityContextRepository()).requireExplicitSave(true)).csrf(c->c.csrfTokenRepository(new HttpSessionCsrfTokenRepository())).exceptionHandling(e->e.authenticationEntryPoint((req,res,ex)->res.sendError(HttpStatus.UNAUTHORIZED.value()))).headers(h->h.frameOptions(f->f.deny()).contentTypeOptions(c->{})).build();}
}