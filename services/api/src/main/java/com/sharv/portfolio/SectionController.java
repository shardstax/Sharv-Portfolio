package com.sharv.portfolio;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1") public class SectionController {
 private final SectionService sections;SectionController(SectionService sections){this.sections=sections;}
 @GetMapping("/public/skill-categories") List<SectionService.CategoryView> publishedCategories(){return sections.publishedCategories();}
 @GetMapping("/public/skills") List<SectionService.SkillView> publishedSkills(){return sections.publishedSkills();}
 @GetMapping("/public/sections") Map<String,Object> published(){return sections.allPublished();}
 @GetMapping("/admin/sections/{kind}") ResponseEntity<?> list(@PathVariable String kind,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="") String search,@RequestParam(defaultValue="order") String sort){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(sections.drafts(kind,page,search,sort));}
 @PostMapping("/admin/sections/{kind}") ResponseEntity<?> create(@PathVariable String kind,@RequestBody JsonNode data,Principal p){return ResponseEntity.status(201).cacheControl(CacheControl.noStore()).body(sections.create(kind,data,p.getName()));}
 record Save(@NotNull JsonNode item,@Min(1) int version){}
 record Version(@Min(1) int version){}
 @PutMapping("/admin/sections/{kind}/{id}") ResponseEntity<?> save(@PathVariable String kind,@PathVariable UUID id,@Valid @RequestBody Save body,Principal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(sections.save(kind,id,body.item(),body.version(),p.getName()));}
 @PostMapping("/admin/sections/{kind}/{id}/{action}") ResponseEntity<?> action(@PathVariable String kind,@PathVariable UUID id,@PathVariable String action,@Valid @RequestBody Version body,Principal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(sections.action(kind,id,body.version(),action,p.getName()));}
}