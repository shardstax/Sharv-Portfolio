package com.sharv.portfolio;
import java.util.Map;
public class InvalidFields extends RuntimeException {
 private final Map<String,String> fields;
 public InvalidFields(Map<String,String> fields){super("Invalid content");this.fields=Map.copyOf(fields);}
 public Map<String,String> fields(){return fields;}
}