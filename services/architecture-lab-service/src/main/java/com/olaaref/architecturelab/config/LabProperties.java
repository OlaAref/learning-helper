package com.olaaref.architecturelab.config;

import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Settings under the {@code lab.*} prefix (see application.yml). Both paths are relative to the repository root,
 * which is found by walking up from the working directory, so the service starts from any folder inside the repo
 * (its own folder, the root, or an IDE default).
 */
@ConfigurationProperties(prefix = "lab")
public record LabProperties(String contentDir, String progressFile) {

  public Path contentPath() {
    return repoRoot().resolve(contentDir);
  }

  public Path progressPath() {
    return repoRoot().resolve(progressFile);
  }

  /** The nearest folder, starting at the working directory, that contains the content directory. */
  private Path repoRoot() {
    Path start = Path.of("").toAbsolutePath();
    for (Path dir = start; dir != null; dir = dir.getParent()) {
      if (Files.isDirectory(dir.resolve(contentDir))) return dir;
    }
    throw new IllegalStateException(
        "Content directory '" + contentDir + "' not found in " + start + " or any parent folder");
  }
}
