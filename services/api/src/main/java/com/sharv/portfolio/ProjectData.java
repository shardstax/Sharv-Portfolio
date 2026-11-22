package com.sharv.portfolio;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.hibernate.validator.constraints.URL;
import java.util.*;
public record ProjectData(@NotBlank @Size(max=100) @Pattern(regexp="[a-z0-9]+(?:-[a-z0-9]+)*") String slug,@NotBlank @Size(max=120) String title,@NotBlank @Size(max=500) String summary,@NotNull @Size(max=20) List<@NotBlank @Size(max=40) String> tags,@Size(max=500) @URL(protocol="https") String sourceUrl,@NotNull @Pattern(regexp="stay|geo") String art,@NotNull @Size(max=20) List<@NotNull @Valid Section> sections,boolean featured,@Min(0) @Max(10000) int sortOrder,UUID coverMediaId,@Size(max=250) String coverAlt,@Size(max=50) List<@NotNull UUID> skillIds,@Size(max=12) List<@NotNull @Valid GalleryImage> gallery) {
 @com.fasterxml.jackson.annotation.JsonIgnore @AssertTrue(message="Cover image requires alt text") public boolean isValidCover(){return coverMediaId==null||(coverAlt!=null&&!coverAlt.isBlank());}
 public ProjectData {if(skillIds==null)skillIds=List.of();if(gallery==null)gallery=List.of();}
 @com.fasterxml.jackson.annotation.JsonIgnore @AssertTrue(message="Skill relationships must be unique") public boolean isUniqueSkills(){return skillIds.stream().distinct().count()==skillIds.size();}
 @com.fasterxml.jackson.annotation.JsonIgnore @AssertTrue(message="Gallery images must be unique") public boolean isUniqueGallery(){return gallery.stream().noneMatch(java.util.Objects::isNull)&&gallery.stream().map(GalleryImage::id).distinct().count()==gallery.size();}
 public record GalleryImage(@NotNull UUID id,@NotBlank @Size(max=250) String alt){}
 public record Section(@NotBlank @Size(max=120) String heading,@NotBlank @Size(max=5000) String body){}
}