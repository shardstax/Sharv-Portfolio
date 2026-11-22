package com.sharv.portfolio;
import java.io.Console;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
@Component @ConditionalOnProperty(name="portfolio.reset-owner",havingValue="true") public class ResetOwner implements ApplicationRunner {
 private final JdbcTemplate db;private final PasswordEncoder encoder;private final TransactionTemplate transaction;private final org.springframework.context.ConfigurableApplicationContext context;
 ResetOwner(JdbcTemplate db,PasswordEncoder encoder,TransactionTemplate transaction,org.springframework.context.ConfigurableApplicationContext context){this.db=db;this.encoder=encoder;this.transaction=transaction;this.context=context;}
 public void run(ApplicationArguments args){try{Console c=System.console();if(c==null)throw new IllegalStateException("An interactive terminal is required");String email=c.readLine("Owner email: ").trim().toLowerCase(Locale.ROOT);char[] password=c.readPassword("New password (at least 12 characters): ");char[] confirmation=c.readPassword("Confirm new password: ");try{if(password==null||password.length<12||new String(password).getBytes(StandardCharsets.UTF_8).length>72||!Arrays.equals(password,confirmation))throw new IllegalArgumentException("Invalid password length or confirmation");String hash=encoder.encode(new String(password));transaction.executeWithoutResult(status->{int updated=db.update("UPDATE admin_user SET password_hash=? WHERE email=? AND active=true",hash,email);if(updated!=1)throw new IllegalStateException("Active owner not found");db.update("DELETE FROM SPRING_SESSION");});c.printf("Password changed; all sessions were signed out.%n");}finally{if(password!=null)Arrays.fill(password,'\0');if(confirmation!=null)Arrays.fill(confirmation,'\0');}}finally{context.close();}}
}