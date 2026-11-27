package com.olaaref.architecturelab.check;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.olaaref.architecturelab.check.Checker.CheckItem;
import com.olaaref.architecturelab.content.ContentRepository;
import com.olaaref.architecturelab.content.Model.Graph;
import com.olaaref.architecturelab.content.Model.GraphEdge;
import com.olaaref.architecturelab.content.Model.GraphNode;
import com.olaaref.architecturelab.content.Model.Task;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Uses the sample task highly-available-design: clients -> load balancers -> app servers -> database. */
class GraphRulesTest {
  private static final Task TASK =
      new ContentRepository(Path.of("src/test/resources/sample-content")).task("s01-sample", "l01-sample", "highly-available-design").orElseThrow();

  private static GraphNode n(String id, String type) {
    return new GraphNode(id, type, "");
  }

  private static GraphEdge e(String from, String to) {
    return new GraphEdge(from, to);
  }

  private static List<CheckItem> run(Graph g) {
    return Checker.check(TASK, null, g).items();
  }

  private static CheckItem rule(List<CheckItem> items, String descriptionStart) {
    return items.stream().filter(i -> i.description().startsWith(descriptionStart)).findFirst().orElseThrow();
  }

  @Test
  void referenceSolutionPassesEveryRule() {
    var report = Checker.check(TASK, null, TASK.solutionGraph());
    assertTrue(report.passed(), report.items().toString());
  }

  @Test
  void emptyOrMissingDiagramFails() {
    assertFalse(Checker.check(TASK, null, null).passed());
    assertFalse(Checker.check(TASK, null, new Graph(List.of(), List.of())).passed());
  }

  @Test
  void singleLoadBalancerIsReportedAsASinglePointOfFailureByName() {
    Graph g = new Graph(
        List.of(n("c", "client"), new GraphNode("l", "lb", "Edge LB"), n("a1", "app"), n("a2", "app"), n("d", "db")),
        List.of(e("c", "l"), e("l", "a1"), e("l", "a2"), e("a1", "d"), e("a2", "d")));
    var items = run(g);
    CheckItem spof = rule(items, "No single failure");
    assertFalse(spof.passed());
    assertEquals("If Edge LB fails, traffic can no longer get through", spof.detail());
    assertTrue(rule(items, "At least two app").passed());
    assertTrue(rule(items, "Every app server sits").passed());
  }

  @Test
  void bypassingTheLoadBalancerBreaksTheRules() {
    Graph g = new Graph(
        List.of(n("c", "client"), n("l", "lb"), n("a1", "app"), n("a2", "app"), n("d", "db")),
        List.of(e("c", "l"), e("c", "a1"), e("l", "a1"), e("l", "a2"), e("a1", "d"), e("a2", "d"), e("c", "d")));
    var items = run(g);
    assertFalse(rule(items, "Clients never talk").passed());
    assertEquals("Client connects directly to Database", rule(items, "Clients never talk").detail());
  }

  @Test
  void appServerNotConnectedToTheDatabaseIsNamed() {
    Graph g = new Graph(
        List.of(n("c", "client"), n("l", "lb"), new GraphNode("a1", "app", "Orders"), n("a2", "app"), n("d", "db")),
        List.of(e("c", "l"), e("l", "a1"), e("l", "a2"), e("a2", "d")));
    var r = rule(run(g), "Every app server can reach");
    assertFalse(r.passed());
    assertTrue(r.detail().startsWith("Orders"), r.detail());
  }

  @Test
  void invalidDiagramsAreRejectedWithoutEvaluatingRules() {
    var unknownType = run(new Graph(List.of(n("x", "teapot")), List.of()));
    assertEquals(1, unknownType.size());
    assertFalse(unknownType.get(0).passed());
    var dangling = run(new Graph(List.of(n("c", "client")), List.of(e("c", "ghost"))));
    assertEquals("A connection points at a missing component", dangling.get(0).detail());
    var duplicate = run(new Graph(List.of(n("c", "client"), n("c", "lb")), List.of()));
    assertFalse(duplicate.get(0).passed());
    var selfLoop = run(new Graph(List.of(n("c", "client")), List.of(e("c", "c"))));
    assertEquals("A component cannot connect to itself", selfLoop.get(0).detail());
  }

  @Test
  void oversizedDiagramsAreRejected() {
    List<GraphNode> many = java.util.stream.IntStream.range(0, GraphRules.MAX_NODES + 1).mapToObj(i -> n("n" + i, "app")).toList();
    assertEquals("The diagram is too large", run(new Graph(many, List.of())).get(0).detail());
  }

  @Test
  void cyclesDoNotHangReachability() {
    Graph g = new Graph(
        List.of(n("c", "client"), n("a1", "app"), n("a2", "app"), n("d", "db")),
        List.of(e("c", "a1"), e("a1", "a2"), e("a2", "a1"), e("a2", "d")));
    assertTrue(Checker.check(TASK, null, g).items().size() > 0);
  }
}
