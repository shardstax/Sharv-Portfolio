package com.sharv.portfolio;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.*;
import org.springframework.security.authentication.*;
import org.springframework.security.core.*;
import org.springframework.security.core.context.*;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1") public class ApiController {
 private final ContentService content; private final SiteConfigService siteConfig; private final UserDetailsService users; private final PasswordEncoder encoder; private final Map<String,Attempt> attempts=new ConcurrentHashMap<>(); private final String dummyHash;
 record Attempt(int count,long until){}
 ApiController(ContentService content,SiteConfigService siteConfig,UserDetailsService users,PasswordEncoder encoder){this.content=content;this.siteConfig=siteConfig;this.users=users;this.encoder=encoder;this.dummyHash=encoder.encode(UUID.randomUUID().toString());}
 @GetMapping("/health") Map<String,String> health(){return Map.of("status","ok");}
 @GetMapping("/public/profile") ProfileData profile(){return content.published();}
 @GetMapping("/public/site-config") SiteConfigData siteConfig(){return siteConfig.published();}
 @GetMapping("/auth/csrf") ResponseEntity<Map<String,String>> csrf(CsrfToken token){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("token",token.getToken(),"headerName",token.getHeaderName()));}
 record Login(@NotBlank @Email @Size(max=254) String email,@NotBlank @Size(max=128) String password){}
 @PostMapping("/auth/login") synchronized ResponseEntity<?> login(@Valid @RequestBody Login login,HttpServletRequest request,HttpServletResponse response){
  String email=login.email().trim().toLowerCase(Locale.ROOT);String ipKey="ip:"+request.getRemoteAddr();String accountKey="account:"+email;long now=System.currentTimeMillis();
  attempts.entrySet().removeIf(e->e.getValue().until()<now);if(attempts.size()>=10000&&(!attempts.containsKey(ipKey)||!attempts.containsKey(accountKey)))return ResponseEntity.status(429).build();
  if(blocked(ipKey,now)||blocked(accountKey,now))return ResponseEntity.status(429).build();
  org.springframework.security.core.userdetails.UserDetails user=null;try{user=users.loadUserByUsername(email);}catch(org.springframework.security.core.userdetails.UsernameNotFoundException ignored){}
  boolean valid=encoder.matches(login.password(),user==null?dummyHash:user.getPassword())&&login.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length<=72&&user!=null&&user.isEnabled();
  if(!valid){fail(ipKey,now);fail(accountKey,now);return ResponseEntity.status(401).cacheControl(CacheControl.noStore()).body(Map.of("message","Invalid credentials"));}
  attempts.remove(ipKey);attempts.remove(accountKey);request.changeSessionId();SecurityContext context=SecurityContextHolder.createEmptyContext();context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(user,null,user.getAuthorities()));SecurityContextHolder.setContext(context);new HttpSessionSecurityContextRepository().saveContext(context,request,response);new org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository().saveToken(null,request,response);return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("email",email));
 }
 private boolean blocked(String key,long now){Attempt a=attempts.get(key);return a!=null&&a.count()>=5&&a.until()>now;}
 private void fail(String key,long now){attempts.compute(key,(k,v)->v==null||v.until()<now?new Attempt(1,now+900000):new Attempt(v.count()+1,v.until()));}
 @GetMapping("/auth/me") ResponseEntity<?> me(Principal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("email",p.getName()));}
 @PostMapping("/auth/logout") ResponseEntity<?> logout(HttpServletRequest req){req.getSession(false).invalidate();SecurityContextHolder.clearContext();return ResponseEntity.noContent().build();}
 @GetMapping("/admin/site-config") ResponseEntity<?> siteDraft(){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(siteConfig.draft());}
 record SaveSite(@Valid @NotNull SiteConfigData config,@Min(1) int version){}
 @PutMapping("/admin/site-config") ResponseEntity<?> saveSite(@Valid @RequestBody SaveSite body,Principal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(siteConfig.save(body.config(),body.version(),p.getName()));}
 @PostMapping("/admin/site-config/publish") ResponseEntity<?> publishSite(@Valid @RequestBody Publish body,Principal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(siteConfig.publish(body.version(),p.getName()));}
 @GetMapping("/admin/profile") ResponseEntity<?> draft(){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(content.draft());}
 record Save(@Valid @NotNull ProfileData profile,@Min(1) int version){}
 record Publish(@Min(1) int version){}
 @PutMapping("/admin/profile") ResponseEntity<?> save(@Valid @RequestBody Save body,Principal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(content.save(body.profile(),body.version(),p.getName()));}
 @PostMapping("/admin/profile/publish") ResponseEntity<?> publish(@Valid @RequestBody Publish body,Principal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(content.publish(body.version(),p.getName()));}
}