package com.olaaref.architecturelab.web;

import com.olaaref.architecturelab.check.Checker;
import com.olaaref.architecturelab.content.ContentRepository;
import com.olaaref.architecturelab.content.Model.Lecture;
import com.olaaref.architecturelab.content.Model.Question;
import com.olaaref.architecturelab.content.Model.Section;
import com.olaaref.architecturelab.content.Model.Task;
import com.olaaref.architecturelab.progress.ProgressStore;
import com.olaaref.architecturelab.web.Views.*;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class PracticeController {
  private final ContentRepository content;
  private final ProgressStore progress;

  public PracticeController(ContentRepository content, ProgressStore progress) {
    this.content = content;
    this.progress = progress;
  }

  // ------------------------------------------------------------------ overview and quizzes

  @GetMapping("/overview")
  public List<SectionView> overview() {
    return content.sections().stream().map(this::view).toList();
  }

  @GetMapping("/quiz/{section}/{lecture}")
  public QuizView quiz(@PathVariable String section, @PathVariable String lecture) {
    Lecture l = lecture(section, lecture);
    List<QuestionView> qs = l.questions().stream()
        .map(q -> {
          var p = progress.quiz(key(section, lecture, q.id()));
          return new QuestionView(q.id(), q.prompt(), q.options(), p.attempts() > 0, p.correct());
        })
        .toList();
    return new QuizView(section, lecture, l.title(), qs);
  }

  @PostMapping("/quiz/{section}/{lecture}/{question}/answer")
  public AnswerResult answer(
      @PathVariable String section,
      @PathVariable String lecture,
      @PathVariable String question,
      @RequestBody AnswerRequest body) {
    Question q = content.question(section, lecture, question).orElseThrow(() -> notFound("question"));
    boolean correct = body.choice() == q.answer();
    progress.recordAnswer(key(section, lecture, question), correct);
    return new AnswerResult(correct, q.answer(), q.explanation());
  }

  // ------------------------------------------------------------------ tasks

  @GetMapping("/tasks/{section}/{lecture}/{task}")
  public TaskView task(@PathVariable String section, @PathVariable String lecture, @PathVariable String task) {
    Lecture l = lecture(section, lecture);
    Task t = content.task(section, lecture, task).orElseThrow(() -> notFound("task"));
    return TaskView.of(section, lecture, l.title(), t, progress.task(key(section, lecture, task)).done());
  }

  @PostMapping("/tasks/{section}/{lecture}/{task}/submit")
  public CheckResponse submit(
      @PathVariable String section,
      @PathVariable String lecture,
      @PathVariable String task,
      @RequestBody SubmitRequest body) {
    Task t = content.task(section, lecture, task).orElseThrow(() -> notFound("task"));
    Checker.Report report = Checker.check(t, body.answers(), body.graph());
    progress.recordCheck(key(section, lecture, task), report.passed());
    return new CheckResponse(
        report.passed(),
        report.items().stream().map(i -> new CheckLine(i.id(), i.description(), i.passed(), i.detail())).toList());
  }

  @GetMapping("/tasks/{section}/{lecture}/{task}/solution")
  public SolutionView solution(@PathVariable String section, @PathVariable String lecture, @PathVariable String task) {
    Task t = content.task(section, lecture, task).orElseThrow(() -> notFound("task"));
    return new SolutionView(t.explanation(), Checker.solution(t), Checker.solutionGraph(t));
  }

  // ------------------------------------------------------------------ helpers

  private SectionView view(Section s) {
    List<LectureView> lectures = s.lectures().stream()
        .map(l -> new LectureView(
            l.id(),
            l.number(),
            l.title(),
            l.questions().size(),
            (int) l.questions().stream().filter(q -> progress.quiz(key(s.id(), l.id(), q.id())).correct()).count(),
            l.tasks().stream()
                .map(t -> {
                  var p = progress.task(key(s.id(), l.id(), t.id()));
                  return new TaskSummary(t.id(), t.title(), t.kind(), t.difficulty(), p.done(), p.attempts());
                })
                .toList()))
        .toList();
    return new SectionView(s.id(), s.course(), s.title(), s.notes(), lectures);
  }

  private Lecture lecture(String section, String lecture) {
    return content.lecture(section, lecture).orElseThrow(() -> notFound("lecture"));
  }

  private static String key(String section, String lecture, String item) {
    return section + "/" + lecture + "/" + item;
  }

  private static ResponseStatusException notFound(String what) {
    return new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown " + what);
  }
}
