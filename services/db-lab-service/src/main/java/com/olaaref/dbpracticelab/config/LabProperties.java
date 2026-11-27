package com.olaaref.dbpracticelab.config;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Settings under the {@code lab.*} prefix (see application.yml). contentDir and progressFile are relative to the
 * repository root, found by walking up from the working directory, so the service starts from any folder in the repo.
 */
@ConfigurationProperties(prefix = "lab")
public record LabProperties(
    String contentDir,
    String progressFile,
    long executeWaitMs,
    Map<String, Target> targets,
    Chaos chaos) {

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

  /** A PostgreSQL server the labs run on. The url points at the maintenance database. */
  public record Target(String url, String user, String password) {}

  /** Commands that crash and restart the "crash" target (docker kill / docker start by default). */
  public record Chaos(String killCommand, String startCommand, long readyTimeoutMs) {}
}
