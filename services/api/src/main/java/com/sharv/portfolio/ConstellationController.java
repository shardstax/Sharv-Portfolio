package com.sharv.portfolio;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.NOT_FOUND;
@RestController @RequestMapping("/api/v1/public/constellation") public class ConstellationController {
 private final ProjectService projects;private final SectionService sections;private final SiteConfigService config;
 ConstellationController(ProjectService projects,SectionService sections,SiteConfigService config){this.projects=projects;this.sections=sections;this.config=config;}
 record Node(String id,String label,String type,String description,double x,double y,String href){}
 record Graph(List<Node> nodes,List<List<String>> edges){}
 @GetMapping Graph graph(){if(config.published().sections().stream().noneMatch(s->s.key().equals("constellation")&&s.enabled()))throw new ResponseStatusException(NOT_FOUND);
  List<ProjectData> all=projects.published();List<SectionService.SkillView> skills=sections.publishedSkills();Map<UUID,SectionService.SkillView> known=new LinkedHashMap<>();for(var s:skills)known.put(s.id(),s);List<ProjectData> related=all.stream().filter(p->p.skillIds().stream().anyMatch(known::containsKey)).toList();LinkedHashSet<UUID> used=new LinkedHashSet<>();for(var p:related)for(UUID id:p.skillIds())if(known.containsKey(id))used.add(id);List<UUID> selected=new ArrayList<>(used);List<Node> nodes=new ArrayList<>();List<List<String>> edges=new ArrayList<>();
  for(int i=0;i<related.size();i++){var p=related.get(i);nodes.add(new Node("project:"+p.slug(),p.title(),"project",p.summary(),15+(i+1)*70.0/(related.size()+1),55,"/projects/"+p.slug()));for(UUID id:p.skillIds())if(known.containsKey(id))edges.add(List.of("project:"+p.slug(),"skill:"+id));}
  for(int i=0;i<selected.size();i++){var id=selected.get(i);var skill=known.get(id);nodes.add(new Node("skill:"+id,skill.name(),"technology","Used in the connected published projects.",12+(i+1)*76.0/(selected.size()+1),i%2==0?18:82,null));}if(nodes.isEmpty())throw new ResponseStatusException(NOT_FOUND);return new Graph(nodes,edges);
 }
}