package com.olaaref.architecturelab.content;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class ContentRepositoryTest {
  private static final String SECTION =
      "id: a\ncourse: C\ntitle: A\nlectures:\n  - {id: l1, number: 1, title: One}\n";

  @Test
  void shippedCourseOutlineLoads() {
    ContentRepository repo = new ContentRepository(Path.of("../../content-architecture"));
    assertEquals(12, repo.sections().size());
    var numbers = repo.sections().stream().flatMap(s -> s.lectures().stream()).map(l -> l.number()).toList();
    assertEquals(54, numbers.size());
    assertEquals(numbers.size(), new HashSet<>(numbers).size(), "lecture numbers are unique");
    assertEquals(numbers.stream().sorted().toList(), numbers, "lectures are in course order");
    assertEquals("Introduction", repo.sections().get(0).title());
  }

  @Test
  void quizIsLoadedWhenPresent(@TempDir Path root) throws IOException {
    writeQuiz(root, "questions:\n  - {id: q1, prompt: P, options: [x, y], answer: 1, explanation: E}\n");
    assertEquals(1, new ContentRepository(root).question("a", "l1", "q1").orElseThrow().answer());
  }

  @Test
  void badAnswerIndexStopsLoading(@TempDir Path root) throws IOException {
    writeQuiz(root, "questions:\n  - {id: q1, prompt: P, options: [x, y], answer: 5, explanation: E}\n");
    var e = assertThrows(IllegalStateException.class, () -> new ContentRepository(root));
    assertTrue(e.getMessage().contains("answer out of range"));
  }

  private static void writeQuiz(Path root, String quiz) throws IOException {
    Path s = Files.createDirectories(root.resolve("a"));
    Files.writeString(s.resolve("section.yml"), SECTION);
    Files.createDirectories(s.resolve("l1"));
    Files.writeString(s.resolve("l1").resolve("quiz.yml"), quiz);
  }
}
