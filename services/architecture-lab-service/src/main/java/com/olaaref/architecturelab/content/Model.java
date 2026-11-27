package com.olaaref.architecturelab.content;

import java.util.List;

/** The content model loaded from content-architecture/ (see its README for the file format). */
public final class Model {
  private Model() {}

  public record Section(String id, String course, String title, String notes, List<Lecture> lectures) {}

  public record Lecture(String id, int number, String title, List<Question> questions, List<Task> tasks) {}

  /** answer is the 0-based index into options. */
  public record Question(String id, String prompt, List<String> options, int answer, String explanation) {}

  /**
   * A practical task. kind decides which of the optional fields are used:
   * <ul>
   *   <li>{@code calc}: parts (numbers to compute)
   *   <li>{@code classify}: categories + items, each item with its correct category
   *   <li>{@code checklist}: items (self-assessed), passMark of them must be ticked
   *   <li>{@code graph}: components (the palette), rules the learner's diagram must satisfy, and a reference
   *       solutionGraph
   * </ul>
   */
  public record Task(
      String id,
      String title,
      String kind,
      String difficulty,
      String statement,
      List<String> hints,
      String explanation,
      List<Part> parts,
      List<String> categories,
      List<Item> items,
      int passMark,
      List<Block> components,
      List<Rule> rules,
      Graph solutionGraph) {}

  /** One number to compute. tolerance is relative (0.01 = 1 %); for an answer of 0 it is absolute. */
  public record Part(String id, String label, String unit, double answer, double tolerance) {}

  /** A thing to classify (category = the right one) or to tick off (category is empty). */
  public record Item(String id, String text, String category) {}

  /** A kind of building block the learner can put in a diagram. */
  public record Block(String id, String label) {}

  /**
   * A requirement on the diagram. Which fields apply depends on type (see content-architecture/README.md):
   * has, edge, no-edge, every-incoming, every-outgoing, reachable, no-spof. max is -1 when unlimited.
   */
  public record Rule(
      String type, String description, String component, String from, String to, int min, int max, List<String> ignore) {}

  /** A diagram: nodes are instances of components, edges are directed. Also the shape of a submission. */
  public record Graph(List<GraphNode> nodes, List<GraphEdge> edges) {}

  public record GraphNode(String id, String type, String label) {}

  public record GraphEdge(String from, String to) {}
}
