package com.olaaref.architecturelab.progress;

import com.olaaref.architecturelab.config.LabProperties;
import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.yaml.snakeyaml.DumperOptions;
import org.yaml.snakeyaml.Yaml;

/** Quiz and task progress kept in a small YAML file (data/architecture-lab/progress.yml, git-ignored). */
@Component
public class ProgressStore {
  public record QuizProgress(int attempts, boolean correct) {}

  public record TaskProgress(int attempts, boolean done) {}

  private final Path file;
  private final Map<String, Map<String, Object>> quiz = new LinkedHashMap<>();
  private final Map<String, Map<String, Object>> tasks = new LinkedHashMap<>();

  @Autowired
  public ProgressStore(LabProperties props) {
    this(props.progressPath());
  }

  public ProgressStore(Path file) {
    this.file = file;
    load();
  }

  public synchronized QuizProgress quiz(String key) {
    Map<String, Object> e = quiz.get(key);
    return e == null ? new QuizProgress(0, false) : new QuizProgress(attempts(e), Boolean.TRUE.equals(e.get("correct")));
  }

  public synchronized TaskProgress task(String key) {
    Map<String, Object> e = tasks.get(key);
    return e == null ? new TaskProgress(0, false) : new TaskProgress(attempts(e), Boolean.TRUE.equals(e.get("done")));
  }

  public synchronized void recordAnswer(String key, boolean correct) {
    Map<String, Object> e = quiz.computeIfAbsent(key, k -> new LinkedHashMap<>());
    e.put("attempts", attempts(e) + 1);
    e.put("correct", correct);
    e.put("last", Instant.now().toString());
    save();
  }

  /** Every submission counts as an attempt; a passing one marks the task done for good. */
  public synchronized void recordCheck(String key, boolean passed) {
    Map<String, Object> e = tasks.computeIfAbsent(key, k -> new LinkedHashMap<>());
    e.put("attempts", attempts(e) + 1);
    if (passed && !Boolean.TRUE.equals(e.get("done"))) {
      e.put("done", true);
      e.put("completedAt", Instant.now().toString());
    }
    save();
  }

  private static int attempts(Map<String, Object> e) {
    return e.get("attempts") instanceof Number n ? n.intValue() : 0;
  }

  @SuppressWarnings("unchecked")
  private void load() {
    if (!Files.exists(file)) return;
    try (Reader r = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
      if (new Yaml().load(r) instanceof Map<?, ?> root) {
        copy(root.get("quiz"), quiz);
        copy(root.get("tasks"), tasks);
      }
    } catch (IOException e) {
      throw new IllegalStateException("Cannot read " + file, e);
    }
  }

  @SuppressWarnings("unchecked")
  private static void copy(Object from, Map<String, Map<String, Object>> to) {
    if (from instanceof Map<?, ?> m) ((Map<String, Map<String, Object>>) m).forEach((k, v) -> to.put(k, new LinkedHashMap<>(v)));
  }

  private void save() {
    try {
      if (file.getParent() != null) Files.createDirectories(file.getParent());
      DumperOptions opts = new DumperOptions();
      opts.setDefaultFlowStyle(DumperOptions.FlowStyle.BLOCK);
      Map<String, Object> root = new LinkedHashMap<>();
      root.put("quiz", quiz);
      root.put("tasks", tasks);
      try (Writer w = Files.newBufferedWriter(file, StandardCharsets.UTF_8)) {
        new Yaml(opts).dump(root, w);
      }
    } catch (IOException e) {
      throw new IllegalStateException("Cannot write " + file, e);
    }
  }
}
