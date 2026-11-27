package com.olaaref.architecturelab.web;

import com.olaaref.architecturelab.content.Model;
import com.olaaref.architecturelab.content.Model.Task;
import java.util.List;
import java.util.Map;

/** JSON shapes of the REST API (answers and solutions are never sent until asked for). */
public final class Views {
  private Views() {}

  public record SectionView(String id, String course, String title, String notes, List<LectureView> lectures) {}

  public record LectureView(
      String id, int number, String title, int quizTotal, int quizCorrect, List<TaskSummary> tasks) {}

  public record TaskSummary(String id, String title, String kind, String difficulty, boolean done, int attempts) {}

  public record QuestionView(String id, String prompt, List<String> options, boolean answered, boolean correct) {}

  public record QuizView(String section, String lecture, String lectureTitle, List<QuestionView> questions) {}

  public record AnswerRequest(int choice) {}

  public record AnswerResult(boolean correct, int correctIndex, String explanation) {}

  public record PartView(String id, String label, String unit) {}

  public record ItemView(String id, String text) {}

  public record ComponentView(String id, String label) {}

  public record TaskView(
      String section,
      String lecture,
      String lectureTitle,
      String id,
      String title,
      String kind,
      String difficulty,
      String statement,
      List<String> hints,
      List<PartView> parts,
      List<String> categories,
      List<ItemView> items,
      int passMark,
      List<ComponentView> components,
      boolean done) {
    static TaskView of(String section, String lecture, String lectureTitle, Task t, boolean done) {
      return new TaskView(
          section,
          lecture,
          lectureTitle,
          t.id(),
          t.title(),
          t.kind(),
          t.difficulty(),
          t.statement(),
          t.hints(),
          t.parts().stream().map(p -> new PartView(p.id(), p.label(), p.unit())).toList(),
          t.categories(),
          t.items().stream().map(i -> new ItemView(i.id(), i.text())).toList(),
          t.passMark(),
          t.components().stream().map(c -> new ComponentView(c.id(), c.label())).toList(),
          done);
    }
  }

  /** answers for calc, classify and checklist tasks; graph for a graph task (the learner's diagram). */
  public record SubmitRequest(Map<String, String> answers, Model.Graph graph) {}

  public record CheckResponse(boolean passed, List<CheckLine> items) {}

  public record CheckLine(String id, String description, boolean passed, String detail) {}

  /** graph is the reference diagram of a graph task, null for other kinds. */
  public record SolutionView(String explanation, Map<String, String> answers, Model.Graph graph) {}
}
