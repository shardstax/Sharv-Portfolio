package com.sharv.portfolio;
import java.util.*;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
@RestControllerAdvice public class ApiErrors {
 @ExceptionHandler(MethodArgumentNotValidException.class) ResponseEntity<?> invalid(MethodArgumentNotValidException exception){Map<String,String> fields=new LinkedHashMap<>();exception.getBindingResult().getFieldErrors().forEach(error->fields.putIfAbsent(error.getField(),Objects.requireNonNullElse(error.getDefaultMessage(),"Invalid value")));exception.getBindingResult().getGlobalErrors().forEach(error->fields.putIfAbsent("content",Objects.requireNonNullElse(error.getDefaultMessage(),"Invalid content")));return response(fields);}
 @ExceptionHandler(InvalidFields.class) ResponseEntity<?> invalidFields(InvalidFields exception){return response(exception.fields());}
 private ResponseEntity<?> response(Map<String,String> fields){return ResponseEntity.badRequest().body(Map.of("type","VALIDATION_ERROR","message","Please check the highlighted fields.","fieldErrors",fields));}
}