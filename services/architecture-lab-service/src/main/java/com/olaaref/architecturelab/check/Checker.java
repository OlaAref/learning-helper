package com.olaaref.architecturelab.check;

import com.olaaref.architecturelab.content.Model.Graph;
import com.olaaref.architecturelab.content.Model.Item;
import com.olaaref.architecturelab.content.Model.Part;
import com.olaaref.architecturelab.content.Model.Task;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Grades a submission for a task. Answers are keyed by part id (calc), item id (classify: the chosen category) or
 * item id (checklist: "true" when ticked); a graph task is graded from the submitted diagram instead. The detail
 * text never reveals the expected answer.
 */
public final class Checker {
  private Checker() {}

  public record CheckItem(String id, String description, boolean passed, String detail) {}

  public record Report(boolean passed, List<CheckItem> items) {}

  public static Report check(Task task, Map<String, String> answers) {
    return check(task, answers, null);
  }

  public static Report check(Task task, Map<String, String> answers, Graph graph) {
    Map<String, String> given = answers == null ? Map.of() : answers;
    List<CheckItem> items = new ArrayList<>();
    boolean passed;
    switch (task.kind()) {
      case "calc" -> {
        for (Part p : task.parts()) items.add(checkPart(p, given.get(p.id())));
        passed = items.stream().allMatch(CheckItem::passed);
      }
      case "classify" -> {
        for (Item i : task.items()) {
          String chosen = given.get(i.id());
          boolean ok = i.category().equals(chosen);
          items.add(new CheckItem(i.id(), i.text(), ok, ok ? "" : chosen == null || chosen.isBlank() ? "Not answered" : "Wrong category"));
        }
        passed = items.stream().allMatch(CheckItem::passed);
      }
      case "graph" -> {
        items.addAll(GraphRules.evaluate(task.components(), task.rules(), graph));
        passed = items.stream().allMatch(CheckItem::passed);
      }
      default -> {
        for (Item i : task.items()) items.add(new CheckItem(i.id(), i.text(), "true".equals(given.get(i.id())), ""));
        passed = items.stream().filter(CheckItem::passed).count() >= task.passMark();
      }
    }
    return new Report(passed, List.copyOf(items));
  }

  /** The reference answers, in the same shape as a submission. Used for "show solution" and by the content test. */
  public static Map<String, String> solution(Task task) {
    Map<String, String> out = new LinkedHashMap<>();
    switch (task.kind()) {
      case "calc" -> task.parts().forEach(p -> out.put(p.id(), BigDecimal.valueOf(p.answer()).stripTrailingZeros().toPlainString()));
      case "classify" -> task.items().forEach(i -> out.put(i.id(), i.category()));
      case "graph" -> {
        // the reference diagram is returned separately (see solutionGraph)
      }
      default -> task.items().forEach(i -> out.put(i.id(), "true"));
    }
    return out;
  }

  /** The reference diagram of a graph task, null for other kinds. */
  public static Graph solutionGraph(Task task) {
    return task.kind().equals("graph") ? task.solutionGraph() : null;
  }

  private static CheckItem checkPart(Part p, String raw) {
    String description = p.unit().isBlank() ? p.label() : p.label() + " (" + p.unit() + ")";
    if (raw == null || raw.isBlank()) return new CheckItem(p.id(), description, false, "Not answered");
    double value;
    try {
      value = parse(raw);
    } catch (NumberFormatException e) {
      return new CheckItem(p.id(), description, false, "Not a number");
    }
    double allowed = p.answer() == 0 ? p.tolerance() : p.tolerance() * Math.abs(p.answer());
    if (Math.abs(value - p.answer()) <= Math.max(allowed, 1e-9)) return new CheckItem(p.id(), description, true, "");
    return new CheckItem(p.id(), description, false, value > p.answer() ? "Too high" : "Too low");
  }

  /** Accepts "1500", "1 500", "1.5", "1,5" and "1e3". */
  private static double parse(String raw) {
    String s = raw.trim().replace(" ", "").replace("_", "");
    if (s.contains(",") && !s.contains(".")) s = s.replace(',', '.');
    double v = Double.parseDouble(s);
    if (Double.isNaN(v) || Double.isInfinite(v)) throw new NumberFormatException(raw);
    return v;
  }
}
