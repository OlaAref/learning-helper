package com.olaaref.architecturelab;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class ArchitectureLabApplication {
  public static void main(String[] args) {
    SpringApplication.run(ArchitectureLabApplication.class, args);
  }
}
