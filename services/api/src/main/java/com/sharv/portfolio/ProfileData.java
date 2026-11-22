package com.sharv.portfolio;
import jakarta.validation.constraints.*;
import org.hibernate.validator.constraints.URL;
public record ProfileData(@NotBlank @Size(max=100) String name,@NotBlank @Size(max=100) String role,@NotBlank @Size(max=100) String location,@NotBlank @Size(max=180) String tagline,@NotBlank @Size(max=500) String intro,@NotBlank @Size(max=3000) String about,@NotBlank @Email @Size(max=254) String email,@URL(protocol="https") @Size(max=500) String github,@URL(protocol="https") @Size(max=500) String linkedin,java.util.UUID resumeMediaId,java.util.UUID portraitMediaId,@Size(max=250) String portraitAlt,@Size(max=10) java.util.List<@jakarta.validation.Valid @NotNull SocialLink> socialLinks) {
 public ProfileData{if(socialLinks==null)socialLinks=java.util.List.of();}
 public record SocialLink(@NotBlank @Size(max=40) String label,@NotBlank @URL(protocol="https") @Size(max=500) String url){}
 @com.fasterxml.jackson.annotation.JsonIgnore @AssertTrue(message="Portrait requires alt text") public boolean isValidPortrait(){return portraitMediaId==null||(portraitAlt!=null&&!portraitAlt.isBlank());}
}