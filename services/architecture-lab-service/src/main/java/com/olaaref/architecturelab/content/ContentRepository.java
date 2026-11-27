package com.olaaref.architecturelab.content;

import com.olaaref.architecturelab.config.LabProperties;
import com.olaaref.architecturelab.check.GraphRules;
import com.olaaref.architecturelab.content.Model.Block;
import com.olaaref.architecturelab.content.Model.Graph;
import com.olaaref.architecturelab.content.Model.GraphEdge;
import com.olaaref.architecturelab.content.Model.GraphNode;
import com.olaaref.architecturelab.content.Model.Item;
import com.olaaref.architecturelab.content.Model.Lecture;
import com.olaaref.architecturelab.content.Model.Part;
import com.olaaref.architecturelab.content.Model.Rule;
import com.olaaref.architecturelab.content.Model.Question;
import com.olaaref.architecturelab.content.Model.Section;
import com.olaaref.architecturelab.content.Model.Task;
import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.yaml.snakeyaml.Yaml;

/** Loads and validates all course content at startup; a malformed file stops the app with its path. */
@Component
public class ContentRepository {
  private static final Set<String> TASK_KINDS = Set.of("calc", "classify", "checklist", "graph");

  private final List<Section> sections;

  @Autowired
  public ContentRepository(LabProperties props) {
    this(props.contentPath());
  }

  public ContentRepository(Path root) {
    this.sections = load(root);
  }

  public List<Section> sections() {
    return sections;
  }

  public Optional<Lecture> lecture(String sectionId, String lectureId) {
    return sections.stream()
        .filter(s -> s.id().equals(sectionId))
        .findFirst()
        .flatMap(s -> s.lectures().stream().filter(l -> l.id().equals(lectureId)).findFirst());
  }

  public Optional<Question> question(String sectionId, String lectureId, String questionId) {
    return lecture(sectionId, lectureId)
        .flatMap(l -> l.questions().stream().filter(q -> q.id().equals(questionId)).findFirst());
  }

  public Optional<Task> task(String sectionId, String lectureId, String taskId) {
    return lecture(sectionId, lectureId).flatMap(l -> l.tasks().stream().filter(t -> t.id().equals(taskId)).findFirst());
  }

  // ---------------------------------------------------------------- loading

  private static List<Section> load(Path root) {
    if (!Files.isDirectory(root)) throw new IllegalStateException("Content directory not found: " + root.toAbsolutePath());
    List<Section> out = new ArrayList<>();
    try (Stream<Path> dirs = Files.list(root)) {
      for (Path dir : dirs.filter(Files::isDirectory).sorted().toList()) {
        if (Files.exists(dir.resolve("section.yml"))) out.add(loadSection(dir));
      }
    } catch (IOException e) {
      throw new IllegalStateException("Cannot read " + root, e);
    }
    Set<String> ids = new HashSet<>();
    for (Section s : out) if (!ids.add(s.id())) throw new IllegalStateException("Duplicate section id " + s.id());
    out.sort(Comparator.comparing(Section::id));
    return List.copyOf(out);
  }

  private static Section loadSection(Path dir) {
    Path file = dir.resolve("section.yml");
    String where = file.toString();
    Map<String, Object> m = Yml.map(read(file), where);
    List<Lecture> lectures = new ArrayList<>();
    Set<String> ids = new HashSet<>();
    for (Object o : Yml.list(m, "lectures", where)) {
      Map<String, Object> lm = Yml.map(o, where + " lectures[]");
      String id = Yml.str(lm, "id", where);
      if (!ids.add(id)) throw new IllegalStateException(where + ": duplicate lecture id " + id);
      Path ldir = dir.resolve(id);
      lectures.add(new Lecture(
          id,
          Yml.integer(lm, "number", where),
          Yml.str(lm, "title", where),
          loadQuiz(ldir.resolve("quiz.yml")),
          loadTasks(ldir)));
    }
    return new Section(
        Yml.str(m, "id", where),
        Yml.str(m, "course", where),
        Yml.str(m, "title", where),
        Yml.str(m, "notes", "", true),
        List.copyOf(lectures));
  }

  private static List<Question> loadQuiz(Path file) {
    if (!Files.exists(file)) return List.of();
    String where = file.toString();
    Map<String, Object> m = Yml.map(read(file), where);
    List<Question> out = new ArrayList<>();
    Set<String> ids = new HashSet<>();
    for (Object o : Yml.list(m, "questions", where)) {
      Map<String, Object> q = Yml.map(o, where + " questions[]");
      String id = Yml.str(q, "id", where);
      String w = where + " question " + id;
      if (!ids.add(id)) throw new IllegalStateException(w + ": duplicate id");
      List<String> options = Yml.strings(q, "options", w);
      int answer = Yml.integer(q, "answer", w);
      if (options.size() < 2) throw new IllegalStateException(w + ": needs at least 2 options");
      if (answer < 0 || answer >= options.size()) throw new IllegalStateException(w + ": answer out of range");
      out.add(new Question(id, Yml.str(q, "prompt", w), options, answer, Yml.str(q, "explanation", w)));
    }
    return List.copyOf(out);
  }

  private static List<Task> loadTasks(Path ldir) {
    if (!Files.isDirectory(ldir)) return List.of();
    List<Task> out = new ArrayList<>();
    Set<String> ids = new HashSet<>();
    try (Stream<Path> files = Files.list(ldir)) {
      for (Path f : files.filter(p -> p.getFileName().toString().startsWith("task-")).sorted().toList()) {
        Task t = loadTask(f);
        if (!ids.add(t.id())) throw new IllegalStateException(f + ": duplicate task id " + t.id());
        out.add(t);
      }
    } catch (IOException e) {
      throw new IllegalStateException("Cannot read " + ldir, e);
    }
    return List.copyOf(out);
  }

  private static Task loadTask(Path file) {
    String where = file.toString();
    Map<String, Object> m = Yml.map(read(file), where);
    String kind = Yml.str(m, "kind", where);
    if (!TASK_KINDS.contains(kind)) throw new IllegalStateException(where + ": bad kind " + kind + " (calc | classify | checklist | graph)");

    List<Part> parts = new ArrayList<>();
    for (Object o : Yml.list(m, "parts", where)) {
      Map<String, Object> pm = Yml.map(o, where + " parts[]");
      parts.add(new Part(
          Yml.str(pm, "id", where),
          Yml.str(pm, "label", where),
          Yml.str(pm, "unit", "", true),
          Yml.number(pm, "answer", where),
          Yml.number(pm, "tolerance", 0.01, where)));
    }
    List<String> categories = Yml.strings(m, "categories", where);
    List<Item> items = new ArrayList<>();
    for (Object o : Yml.list(m, "items", where)) {
      Map<String, Object> im = Yml.map(o, where + " items[]");
      items.add(new Item(Yml.str(im, "id", where), Yml.str(im, "text", where), Yml.str(im, "category", "", true)));
    }

    List<Block> components = new ArrayList<>();
    for (Object o : Yml.list(m, "components", where)) {
      Map<String, Object> cm = Yml.map(o, where + " components[]");
      components.add(new Block(Yml.str(cm, "id", where), Yml.str(cm, "label", where)));
    }
    List<Rule> rules = new ArrayList<>();
    for (Object o : Yml.list(m, "rules", where)) rules.add(loadRule(Yml.map(o, where + " rules[]"), components, where));
    Graph solutionGraph = !kind.equals("graph") || m.get("solution") == null ? null : loadGraph(Yml.map(m.get("solution"), where + " solution"), where);

    switch (kind) {
      case "graph" -> {
        if (components.size() < 2) throw new IllegalStateException(where + ": a graph task needs at least 2 components");
        requireUnique(components.stream().map(Block::id).toList(), where, "component");
        if (rules.isEmpty()) throw new IllegalStateException(where + ": a graph task needs rules");
        if (solutionGraph == null) throw new IllegalStateException(where + ": a graph task needs a solution (nodes and edges)");
        GraphRules.validate(components, solutionGraph).ifPresent(msg -> {
          throw new IllegalStateException(where + ": solution is not a valid diagram: " + msg);
        });
      }
      case "calc" -> {
        if (parts.isEmpty()) throw new IllegalStateException(where + ": a calc task needs parts");
        requireUnique(parts.stream().map(Part::id).toList(), where, "part");
      }
      case "classify" -> {
        if (categories.size() < 2) throw new IllegalStateException(where + ": a classify task needs at least 2 categories");
        if (items.isEmpty()) throw new IllegalStateException(where + ": a classify task needs items");
        requireUnique(items.stream().map(Item::id).toList(), where, "item");
        for (Item i : items) {
          if (!categories.contains(i.category())) {
            throw new IllegalStateException(where + ": item " + i.id() + " needs a category from the categories list");
          }
        }
      }
      default -> {
        if (items.isEmpty()) throw new IllegalStateException(where + ": a checklist task needs items");
        requireUnique(items.stream().map(Item::id).toList(), where, "item");
      }
    }
    int passMark = kind.equals("checklist") ? Yml.integerOr(m, "passMark", items.size(), where) : 0;
    if (kind.equals("checklist") && (passMark < 1 || passMark > items.size())) {
      throw new IllegalStateException(where + ": passMark must be between 1 and the number of items");
    }
    return new Task(
        Yml.str(m, "id", where),
        Yml.str(m, "title", where),
        kind,
        Yml.str(m, "difficulty", "medium", true),
        Yml.str(m, "statement", where),
        Yml.strings(m, "hints", where),
        Yml.str(m, "explanation", where),
        List.copyOf(parts),
        List.copyOf(categories),
        List.copyOf(items),
        passMark,
        List.copyOf(components),
        List.copyOf(rules),
        solutionGraph);
  }

  private static final Set<String> RULE_TYPES =
      Set.of("has", "edge", "no-edge", "every-incoming", "every-outgoing", "reachable", "no-spof");

  private static Rule loadRule(Map<String, Object> rm, List<Block> components, String where) {
    String type = Yml.str(rm, "type", where);
    if (!RULE_TYPES.contains(type)) throw new IllegalStateException(where + ": bad rule type " + type);
    Rule r = new Rule(
        type,
        Yml.str(rm, "description", where),
        Yml.str(rm, "component", "", true),
        Yml.str(rm, "from", "", true),
        Yml.str(rm, "to", "", true),
        Yml.integerOr(rm, "min", 1, where),
        Yml.integerOr(rm, "max", -1, where),
        List.copyOf(Yml.strings(rm, "ignore", where)));
    Set<String> known = new HashSet<>();
    components.forEach(c -> known.add(c.id()));
    List<String> needs =
        switch (type) {
          case "has" -> List.of(r.component());
          case "every-incoming" -> List.of(r.component(), r.from());
          case "every-outgoing" -> List.of(r.component(), r.to());
          default -> List.of(r.from(), r.to());
        };
    for (String ref : needs) {
      if (!known.contains(ref)) throw new IllegalStateException(where + ": rule '" + type + "' needs a component from the components list, got '" + ref + "'");
    }
    for (String ref : r.ignore()) {
      if (!known.contains(ref)) throw new IllegalStateException(where + ": ignore refers to unknown component '" + ref + "'");
    }
    return r;
  }

  private static Graph loadGraph(Map<String, Object> sm, String where) {
    List<GraphNode> nodes = new ArrayList<>();
    for (Object o : Yml.list(sm, "nodes", where)) {
      Map<String, Object> nm = Yml.map(o, where + " solution.nodes[]");
      nodes.add(new GraphNode(Yml.str(nm, "id", where), Yml.str(nm, "type", where), Yml.str(nm, "label", "", true)));
    }
    List<GraphEdge> edges = new ArrayList<>();
    for (Object o : Yml.list(sm, "edges", where)) {
      Map<String, Object> em = Yml.map(o, where + " solution.edges[]");
      edges.add(new GraphEdge(Yml.str(em, "from", where), Yml.str(em, "to", where)));
    }
    return new Graph(List.copyOf(nodes), List.copyOf(edges));
  }

  private static void requireUnique(List<String> ids, String where, String what) {
    if (new HashSet<>(ids).size() != ids.size()) throw new IllegalStateException(where + ": duplicate " + what + " id");
  }

  private static Object read(Path file) {
    try (Reader r = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
      return new Yaml().load(r);
    } catch (IOException e) {
      throw new IllegalStateException("Cannot read " + file, e);
    }
  }
}
