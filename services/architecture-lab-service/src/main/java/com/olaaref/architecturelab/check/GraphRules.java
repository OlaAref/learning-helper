package com.olaaref.architecturelab.check;

import com.olaaref.architecturelab.check.Checker.CheckItem;
import com.olaaref.architecturelab.content.Model.Block;
import com.olaaref.architecturelab.content.Model.Graph;
import com.olaaref.architecturelab.content.Model.GraphEdge;
import com.olaaref.architecturelab.content.Model.GraphNode;
import com.olaaref.architecturelab.content.Model.Rule;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** Evaluates a task's rules against a diagram. Pure functions; the detail text never reveals the reference design. */
public final class GraphRules {
  public static final int MAX_NODES = 60;
  public static final int MAX_EDGES = 200;

  private GraphRules() {}

  /** An error message when the diagram cannot be evaluated at all (unknown type, dangling edge, too big, ...). */
  public static Optional<String> validate(List<Block> components, Graph g) {
    List<GraphNode> nodes = nodes(g);
    List<GraphEdge> edges = edges(g);
    if (nodes.size() > MAX_NODES || edges.size() > MAX_EDGES) return Optional.of("The diagram is too large");
    Set<String> types = new HashSet<>();
    components.forEach(c -> types.add(c.id()));
    Set<String> ids = new HashSet<>();
    for (GraphNode n : nodes) {
      if (n.id() == null || !ids.add(n.id())) return Optional.of("Every component needs its own id");
      if (!types.contains(n.type())) return Optional.of("Unknown component type " + n.type());
    }
    for (GraphEdge e : edges) {
      if (!ids.contains(e.from()) || !ids.contains(e.to())) return Optional.of("A connection points at a missing component");
      if (e.from().equals(e.to())) return Optional.of("A component cannot connect to itself");
    }
    return Optional.empty();
  }

  public static List<CheckItem> evaluate(List<Block> components, List<Rule> rules, Graph g) {
    Optional<String> invalid = validate(components, g);
    if (invalid.isPresent()) return List.of(new CheckItem("diagram", "The diagram is valid", false, invalid.get()));

    Diagram d = new Diagram(components, nodes(g), edges(g));
    List<CheckItem> out = new ArrayList<>();
    for (int i = 0; i < rules.size(); i++) {
      Rule r = rules.get(i);
      String detail = violation(d, r);
      out.add(new CheckItem("r" + i, r.description(), detail == null, detail == null ? "" : detail));
    }
    return out;
  }

  /** null when the rule holds, otherwise a short explanation about the learner's own diagram. */
  private static String violation(Diagram d, Rule r) {
    switch (r.type()) {
      case "has" -> {
        int n = d.ofType(r.component()).size();
        if (n < r.min()) return "Found " + n + ", need at least " + r.min();
        if (r.max() >= 0 && n > r.max()) return "Found " + n + ", at most " + r.max() + " allowed";
        return null;
      }
      case "edge" -> {
        return d.hasEdge(r.from(), r.to()) ? null : "No connection yet";
      }
      case "no-edge" -> {
        for (GraphEdge e : d.edges) {
          if (d.type(e.from()).equals(r.from()) && d.type(e.to()).equals(r.to())) {
            return d.name(e.from()) + " connects directly to " + d.name(e.to());
          }
        }
        return null;
      }
      case "every-incoming" -> {
        List<GraphNode> xs = d.ofType(r.component());
        if (xs.isEmpty()) return "None added yet";
        for (GraphNode n : xs) {
          boolean ok = d.edges.stream().anyMatch(e -> e.to().equals(n.id()) && d.type(e.from()).equals(r.from()));
          if (!ok) return d.name(n.id()) + " is not reached from the right place";
        }
        return null;
      }
      case "every-outgoing" -> {
        List<GraphNode> xs = d.ofType(r.component());
        if (xs.isEmpty()) return "None added yet";
        for (GraphNode n : xs) {
          boolean ok = d.edges.stream().anyMatch(e -> e.from().equals(n.id()) && d.type(e.to()).equals(r.to()));
          if (!ok) return d.name(n.id()) + " does not connect to the right place";
        }
        return null;
      }
      case "reachable" -> {
        return unreachable(d, r.from(), r.to(), Set.of());
      }
      case "no-spof" -> {
        String base = unreachable(d, r.from(), r.to(), Set.of());
        if (base != null) return base;
        Set<String> ignored = new HashSet<>(r.ignore());
        for (GraphNode n : d.nodes) {
          if (ignored.contains(n.type())) continue;
          if (unreachable(d, r.from(), r.to(), Set.of(n.id())) != null) {
            return "If " + d.name(n.id()) + " fails, traffic can no longer get through";
          }
        }
        return null;
      }
      default -> {
        return "Unknown rule";
      }
    }
  }

  /** null when every "from" node still reaches some "to" node with the removed nodes gone, else an explanation. */
  private static String unreachable(Diagram d, String from, String to, Set<String> removed) {
    List<GraphNode> sources = d.ofType(from).stream().filter(n -> !removed.contains(n.id())).toList();
    List<GraphNode> targets = d.ofType(to).stream().filter(n -> !removed.contains(n.id())).toList();
    if (sources.isEmpty() || targets.isEmpty()) return "Missing components on the path";
    Set<String> goal = new HashSet<>();
    targets.forEach(t -> goal.add(t.id()));
    for (GraphNode s : sources) {
      if (!reaches(d, s.id(), goal, removed)) return d.name(s.id()) + " cannot reach the destination";
    }
    return null;
  }

  private static boolean reaches(Diagram d, String start, Set<String> goal, Set<String> removed) {
    ArrayDeque<String> queue = new ArrayDeque<>(List.of(start));
    Set<String> seen = new HashSet<>(queue);
    while (!queue.isEmpty()) {
      String cur = queue.poll();
      if (goal.contains(cur)) return true;
      for (GraphEdge e : d.edges) {
        if (e.from().equals(cur) && !removed.contains(e.to()) && seen.add(e.to())) queue.add(e.to());
      }
    }
    return false;
  }

  private static List<GraphNode> nodes(Graph g) {
    return g == null || g.nodes() == null ? List.of() : g.nodes();
  }

  private static List<GraphEdge> edges(Graph g) {
    return g == null || g.edges() == null ? List.of() : g.edges();
  }

  /** The diagram with a few lookups. */
  private static final class Diagram {
    final List<GraphNode> nodes;
    final List<GraphEdge> edges;
    private final Map<String, GraphNode> byId = new HashMap<>();
    private final Map<String, String> componentLabel = new HashMap<>();

    Diagram(List<Block> components, List<GraphNode> nodes, List<GraphEdge> edges) {
      this.nodes = nodes;
      this.edges = edges;
      nodes.forEach(n -> byId.put(n.id(), n));
      components.forEach(c -> componentLabel.put(c.id(), c.label()));
    }

    List<GraphNode> ofType(String type) {
      return nodes.stream().filter(n -> n.type().equals(type)).toList();
    }

    String type(String nodeId) {
      return byId.get(nodeId).type();
    }

    boolean hasEdge(String fromType, String toType) {
      return edges.stream().anyMatch(e -> type(e.from()).equals(fromType) && type(e.to()).equals(toType));
    }

    String name(String nodeId) {
      GraphNode n = byId.get(nodeId);
      return n.label() == null || n.label().isBlank() ? componentLabel.get(n.type()) : n.label();
    }
  }
}
