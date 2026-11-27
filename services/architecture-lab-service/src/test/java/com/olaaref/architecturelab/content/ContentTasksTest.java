package com.olaaref.architecturelab.content;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.olaaref.architecturelab.check.Checker;
import com.olaaref.architecturelab.content.Model.Task;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** Every task in the shipped content and in the sample content must be solvable by its own reference answers. */
class ContentTasksTest {
  private static final Path SAMPLE = Path.of("src/test/resources/sample-content");
  private static final Path SHIPPED = Path.of("../../content-architecture");
  private static final String BLOCKS = "components:\n  - {id: a, label: A}\n  - {id: b, label: B}\n";

  @Test
  void sampleContentHasATaskOfEachKind() {
    var kinds = all(new ContentRepository(SAMPLE)).stream().map(Task::kind).collect(Collectors.toSet());
    assertEquals(Set.of("calc", "classify", "checklist", "graph"), kinds);
  }

  @Test
  void everyTaskIsSolvableAndNotPassableByDoingNothing() {
    for (Path root : new Path[] {SAMPLE, SHIPPED}) {
      for (Task t : all(new ContentRepository(root))) {
        assertFalse(t.explanation().isBlank(), t.id() + " needs an explanation");
        assertTrue(Checker.check(t, Checker.solution(t), Checker.solutionGraph(t)).passed(), t.id() + ": reference answers must pass");
        assertFalse(Checker.check(t, Map.of(), null).passed(), t.id() + ": an empty submission must not pass");
      }
    }
  }

  @Test
  void classifyItemWithUnknownCategoryStopsLoading(@TempDir Path root) throws IOException {
    write(root, "kind: classify\ncategories: [A, B]\nitems:\n  - {id: i1, text: x, category: C}\n");
    assertFails(root, "needs a category");
  }

  @Test
  void calcWithoutPartsAndBadKindStopLoading(@TempDir Path root) throws IOException {
    write(root, "kind: calc\n");
    assertFails(root, "needs parts");
    write(root, "kind: teapot\n");
    assertFails(root, "bad kind");
  }

  @Test
  void graphTasksNeedRulesBlocksAndAValidSolution(@TempDir Path root) throws IOException {
    write(root, "kind: graph\n" + BLOCKS);
    assertFails(root, "needs rules");
    write(root, "kind: graph\n" + BLOCKS + "rules:\n  - {type: edge, from: a, to: b, description: d}\n");
    assertFails(root, "needs a solution");
    write(root, "kind: graph\n" + BLOCKS + "rules:\n  - {type: edge, from: a, to: zzz, description: d}\nsolution: {nodes: [], edges: []}\n");
    assertFails(root, "from the components list");
    write(root, "kind: graph\n" + BLOCKS + "rules:\n  - {type: wobble, description: d}\nsolution: {nodes: [], edges: []}\n");
    assertFails(root, "bad rule type");
    write(root, "kind: graph\n" + BLOCKS + "rules:\n  - {type: edge, from: a, to: b, description: d}\nsolution:\n  nodes: [{id: n1, type: q}]\n");
    assertFails(root, "not a valid diagram");
  }

  @Test
  void checklistPassMarkMustFit(@TempDir Path root) throws IOException {
    write(root, "kind: checklist\npassMark: 3\nitems:\n  - {id: c1, text: x}\n");
    assertFails(root, "passMark");
  }

  private static void assertFails(Path root, String messagePart) {
    var e = assertThrows(IllegalStateException.class, () -> new ContentRepository(root));
    assertTrue(e.getMessage().contains(messagePart), e.getMessage());
  }

  private static List<Task> all(ContentRepository repo) {
    return repo.sections().stream().flatMap(s -> s.lectures().stream()).flatMap(l -> l.tasks().stream()).toList();
  }

  private static void write(Path root, String body) throws IOException {
    Path s = Files.createDirectories(root.resolve("a"));
    Files.writeString(s.resolve("section.yml"), "id: a\ncourse: C\ntitle: A\nlectures:\n  - {id: l1, number: 1, title: One}\n");
    Path l = Files.createDirectories(s.resolve("l1"));
    Files.writeString(l.resolve("task-01.yml"), "id: t1\ntitle: T\nstatement: S\nexplanation: E\n" + body);
  }
}
