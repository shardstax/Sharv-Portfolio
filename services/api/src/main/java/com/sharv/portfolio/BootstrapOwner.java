package com.sharv.portfolio;
import java.io.Console;
import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
@Component @ConditionalOnProperty(name="portfolio.bootstrap",havingValue="true") public class BootstrapOwner implements ApplicationRunner {
 private final JdbcTemplate db;private final PasswordEncoder encoder;private final org.springframework.context.ConfigurableApplicationContext context;
 BootstrapOwner(JdbcTemplate db,PasswordEncoder encoder,org.springframework.context.ConfigurableApplicationContext context){this.db=db;this.encoder=encoder;this.context=context;}
 public void run(ApplicationArguments args){try{Console c=System.console();if(c==null)throw new IllegalStateException("An interactive terminal is required");if(db.queryForObject("SELECT count(*) FROM admin_user",Integer.class)>0)throw new IllegalStateException("An owner already exists; bootstrap cannot overwrite it");String email=c.readLine("Owner email: ").trim().toLowerCase(Locale.ROOT);char[] password=c.readPassword("Owner password (at least 12 characters): ");char[] confirm=c.readPassword("Confirm password: ");try{if(!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")||email.length()>254||password==null||password.length<12||new String(password).getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72||!Arrays.equals(password,confirm))throw new IllegalArgumentException("Invalid email or password confirmation/length");db.update("INSERT INTO admin_user(id,email,password_hash) VALUES(?,?,?)",UUID.randomUUID(),email,encoder.encode(new String(password)));c.printf("Owner created.%n");}finally{if(password!=null)Arrays.fill(password,'\0');if(confirm!=null)Arrays.fill(confirm,'\0');}}finally{context.close();}}
}