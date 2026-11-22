package com.sharv.portfolio;
import java.security.Principal;
import java.util.UUID;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
@RestController @RequestMapping("/api/v1") public class MediaController {
 private final MediaService media;MediaController(MediaService media){this.media=media;}
 @GetMapping("/admin/media") ResponseEntity<?> list(@RequestParam(defaultValue="0") int page){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(media.list(page));}
 @PostMapping("/admin/media") ResponseEntity<?> upload(@RequestPart("file") MultipartFile file,@RequestParam("altText") String alt,Principal p){return ResponseEntity.status(201).cacheControl(CacheControl.noStore()).body(media.upload(file,alt,p.getName()));}
 record Alt(@jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max=250) String altText){}
 @PatchMapping("/admin/media/{id}") ResponseEntity<?> edit(@PathVariable UUID id,@jakarta.validation.Valid @RequestBody Alt body,Principal principal){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(media.editAlt(id,body.altText(),principal.getName()));}
 @DeleteMapping("/admin/media/{id}") ResponseEntity<?> remove(@PathVariable UUID id,Principal principal){media.remove(id,principal.getName());return ResponseEntity.noContent().build();}
 @PostMapping("/admin/media/{id}/restore") ResponseEntity<?> restore(@PathVariable UUID id,Principal principal){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(media.restore(id,principal.getName()));}
 @GetMapping("/admin/media/{id}") ResponseEntity<byte[]> privateFile(@PathVariable UUID id){return response(id,false);}
 @GetMapping("/public/media/{id}") ResponseEntity<byte[]> publicFile(@PathVariable UUID id){if(!media.isPublished(id))throw new ResponseStatusException(NOT_FOUND);return response(id,true);}
 private ResponseEntity<byte[]> response(UUID id,boolean published){var a=media.find(id);if(a.deleted())throw new ResponseStatusException(NOT_FOUND);return ResponseEntity.ok().contentType(MediaType.parseMediaType(a.mimeType())).header(HttpHeaders.CONTENT_DISPOSITION,a.mimeType().equals("application/pdf")?"attachment":"inline").header("X-Content-Type-Options","nosniff").cacheControl(published?CacheControl.noCache():CacheControl.noStore()).body(media.read(id));}
}
