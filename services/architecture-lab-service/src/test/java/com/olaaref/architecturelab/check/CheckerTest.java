package com.olaaref.architecturelab.check;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.olaaref.architecturelab.content.Model.Item;
import com.olaaref.architecturelab.content.Model.Part;
import com.olaaref.architecturelab.content.Model.Task;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class CheckerTest {
  private static Task calc(double answer, double tolerance) {
    return new Task("t", "T", "calc", "easy", "s", List.of(), "e",
        List.of(new Part("p", "Label", "ms", answer, tolerance)), List.of(), List.of(), 0, List.of(), List.of(), null);
  }

  private static Task classify() {
    return new Task("t", "T", "classify", "easy", "s", List.of(), "e", List.of(), List.of("A", "B"),
        List.of(new Item("i1", "one", "A"), new Item("i2", "two", "B")), 0, List.of(), List.of(), null);
  }

  private static Task checklist() {
    return new Task("t", "T", "checklist", "easy", "s", List.of(), "e", List.of(), List.of(),
        List.of(new Item("c1", "x", ""), new Item("c2", "y", ""), new Item("c3", "z", "")), 2, List.of(), List.of(), null);
  }

  @Test
  void calcAcceptsWithinRelativeTolerance() {
    Task t = calc(500, 0.01);
    assertTrue(Checker.check(t, Map.of("p", "504")).passed());
    assertTrue(Checker.check(t, Map.of("p", "496")).passed());
    assertFalse(Checker.check(t, Map.of("p", "506")).passed());
  }

  @Test
  void calcSaysTooHighOrTooLowWithoutRevealingTheAnswer() {
    Task t = calc(500, 0.01);
    assertEquals("Too high", Checker.check(t, Map.of("p", "900")).items().get(0).detail());
    assertEquals("Too low", Checker.check(t, Map.of("p", "100")).items().get(0).detail());
  }

  @Test
  void calcParsesCommonNumberFormatsAndRejectsGarbage() {
    Task t = calc(1500.5, 0.001);
    assertTrue(Checker.check(t, Map.of("p", "1 500,5")).passed());
    assertTrue(Checker.check(t, Map.of("p", "1.5005e3")).passed());
    assertEquals("Not a number", Checker.check(t, Map.of("p", "abc")).items().get(0).detail());
    assertEquals("Not a number", Checker.check(t, Map.of("p", "NaN")).items().get(0).detail());
    assertEquals("Not answered", Checker.check(t, Map.of()).items().get(0).detail());
  }

  @Test
  void calcWithZeroAnswerUsesAbsoluteTolerance() {
    assertTrue(Checker.check(calc(0, 0.5), Map.of("p", "0.4")).passed());
    assertFalse(Checker.check(calc(0, 0.5), Map.of("p", "0.6")).passed());
  }

  @Test
  void classifyNeedsEveryItemRight() {
    Task t = classify();
    assertTrue(Checker.check(t, Map.of("i1", "A", "i2", "B")).passed());
    var r = Checker.check(t, Map.of("i1", "A", "i2", "A"));
    assertFalse(r.passed());
    assertTrue(r.items().get(0).passed());
    assertEquals("Wrong category", r.items().get(1).detail());
    assertEquals("Not answered", Checker.check(t, Map.of("i1", "A")).items().get(1).detail());
  }

  @Test
  void checklistPassesAtThePassMark() {
    Task t = checklist();
    assertFalse(Checker.check(t, Map.of("c1", "true")).passed());
    assertTrue(Checker.check(t, Map.of("c1", "true", "c3", "true")).passed());
    assertFalse(Checker.check(t, Map.of("c1", "false", "c2", "false", "c3", "false")).passed());
  }

  @Test
  void solutionPassesItsOwnCheckAndEmptyDoesNot() {
    for (Task t : List.of(calc(525.6, 0.01), classify(), checklist())) {
      assertTrue(Checker.check(t, Checker.solution(t)).passed(), t.kind());
      assertFalse(Checker.check(t, Map.of()).passed(), t.kind());
      assertFalse(Checker.check(t, null).passed(), t.kind());
    }
  }
}
