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
 @GetMapping Graph graph(){
  if(config.published().sections().stream().noneMatch(s->s.key().equals("constellation")&&s.enabled()))throw new ResponseStatusException(NOT_FOUND);
  List<ProjectData> projectsPublished=projects.published();List<SectionService.SkillView> skills=sections.publishedSkills();Map<UUID,SectionService.SkillView> known=new LinkedHashMap<>();skills.forEach(s->known.put(s.id(),s));
  List<SectionData.Experience> experience=sections.published("experience").stream().map(x->(SectionData.Experience)x).filter(e->e.skillIds().stream().anyMatch(known::containsKey)).toList();
  List<ProjectData> related=projectsPublished.stream().filter(p->p.skillIds().stream().anyMatch(known::containsKey)).toList();LinkedHashSet<UUID> used=new LinkedHashSet<>();related.forEach(p->p.skillIds().stream().filter(known::containsKey).forEach(used::add));experience.forEach(e->e.skillIds().stream().filter(known::containsKey).forEach(used::add));
  List<Node> nodes=new ArrayList<>();List<List<String>> edges=new ArrayList<>();int total=related.size()+experience.size();int idx=0;
  for(ProjectData p:related){String id="project:"+p.slug();double x=total<2?50:18+64.0*idx/(total-1);nodes.add(new Node(id,p.title(),"project",p.summary(),x,48,"/projects/"+p.slug()));p.skillIds().stream().filter(known::containsKey).forEach(skill->edges.add(List.of(id,"skill:"+skill)));idx++;}
  for(int i=0;i<experience.size();i++){var e=experience.get(i);String id="experience:"+i;double x=total<2?50:18+64.0*idx/(total-1);nodes.add(new Node(id,e.title()+" / "+e.organization(),"experience",e.summary()+" "+e.period(),x,57,null));e.skillIds().stream().filter(known::containsKey).forEach(skill->edges.add(List.of(id,"skill:"+skill)));idx++;}
  int j=0;for(UUID id:used){var s=known.get(id);nodes.add(new Node("skill:"+id,s.name(),"technology","A published skill connected to real project and experience entries.",8+84.0*(j+1)/(used.size()+1),j%2==0?18:84,null));j++;}
  if(nodes.isEmpty())throw new ResponseStatusException(NOT_FOUND);return new Graph(nodes,edges);
 }
}
