package com.sharv.portfolio;
import jakarta.validation.constraints.*;
import java.util.List;import java.util.UUID;
public final class SectionData {
 private SectionData(){}
 public record Experience(@NotBlank @Size(max=120) String title,@NotBlank @Size(max=120) String organization,@NotBlank @Size(max=120) String location,@NotBlank @Size(max=80) String period,@NotBlank @Size(max=500) String summary,@NotNull @Size(max=20) List<@NotBlank @Size(max=600) String> achievements,@Min(0) @Max(10000) int sortOrder,@NotNull @Size(max=50) List<@NotNull UUID> skillIds){
  public Experience{if(achievements==null)achievements=List.of();if(skillIds==null)skillIds=List.of();}
  @com.fasterxml.jackson.annotation.JsonIgnore @AssertTrue(message="Experience skills must be unique") public boolean isUniqueSkills(){return skillIds.stream().distinct().count()==skillIds.size();}
 }
 public record SkillCategory(@NotBlank @Size(max=100) String name,@NotBlank @Size(max=300) String description,@NotBlank @Size(max=8) String icon,@Min(0) @Max(10000) int sortOrder){}
 public record Skill(@NotBlank @Size(max=40) String name,@NotNull java.util.UUID categoryId,@Min(0) @Max(10000) int sortOrder){}
 public record Article(@NotBlank @Size(max=100) @Pattern(regexp="[a-z0-9]+(?:-[a-z0-9]+)*") String slug,@NotBlank @Size(max=160) String title,@NotBlank @Size(max=500) String excerpt,@NotBlank @Size(max=100000) String bodyMarkdown,@NotBlank @Size(max=100) String category,@NotNull @Size(max=20) List<@NotBlank @Size(max=40) String> tags,@Min(0) @Max(10000) int sortOrder,java.util.UUID coverMediaId,@Size(max=250) String coverAlt,@Size(max=12) List<@NotNull @jakarta.validation.Valid MediaReference> attachments){
  public Article{if(attachments==null)attachments=List.of();}
  @com.fasterxml.jackson.annotation.JsonIgnore @AssertTrue(message="Article media requires descriptions and unique files") public boolean isValidMedia(){return (coverMediaId==null||(coverAlt!=null&&!coverAlt.isBlank()))&&attachments.stream().noneMatch(java.util.Objects::isNull)&&attachments.stream().map(MediaReference::id).distinct().count()==attachments.size();}
 }
 public record MediaReference(@NotNull java.util.UUID id,@NotBlank @Size(max=250) String alt){}
 public record Education(@NotBlank @Size(max=160) String institution,@NotBlank @Size(max=200) String credential,@NotBlank @Size(max=120) String location,@NotBlank @Size(max=80) String period,@Min(0) @Max(10000) int sortOrder){}
}
