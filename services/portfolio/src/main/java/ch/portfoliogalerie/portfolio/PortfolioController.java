package ch.portfoliogalerie.portfolio;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api")
class PortfolioController {
    record Action(String action) {}
    record Block(Boolean blocked) {}
    record Dashboard(List<PortfolioStore.Entry> entries, List<Accounts.Member> members) {}
    record Detail(@JsonUnwrapped Portfolio portfolio, boolean canManage) {}

    private final PortfolioStore store;
    private final Accounts accounts;

    PortfolioController(PortfolioStore store, Accounts accounts) {
        this.store = store;
        this.accounts = accounts;
    }

    @GetMapping("/portfolios")
    List<Portfolio> list(@RequestParam(required = false) String tag) {
        return store.list().stream()
            .filter(portfolio -> tag == null || portfolio.tags().stream().anyMatch(tag::equalsIgnoreCase))
            .toList();
    }

    @GetMapping("/portfolios/{slug}")
    Detail detail(HttpServletRequest request, @PathVariable String slug) {
        Portfolio portfolio = store.detail(slug);
        var actor = accounts.current(request);
        return new Detail(portfolio, actor != null && (actor.owner() || store.isCreator(actor, portfolio.siteId())));
    }

    @PostMapping("/portfolios")
    ResponseEntity<Portfolio> publish(HttpServletRequest request, @RequestBody PortfolioDraft draft) {
        Portfolio portfolio = store.publish(accounts.mutation(request), draft.validate());
        return ResponseEntity.created(URI.create("/api/portfolios/" + portfolio.slug())).body(portfolio);
    }

    @PutMapping("/portfolios/{slug}")
    Portfolio update(HttpServletRequest request, @PathVariable String slug, @RequestBody PortfolioDraft draft) {
        return store.update(accounts.mutation(request), slug, draft.validate());
    }

    @DeleteMapping("/portfolios/{slug}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void trash(HttpServletRequest request, @PathVariable String slug) {
        store.change(accounts.mutation(request), slug, "delete");
    }

    @PatchMapping("/portfolios/{slug}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void change(HttpServletRequest request, @PathVariable String slug, @RequestBody Action action) {
        var actor = accounts.mutation(request);
        if (action.action() == null || !List.of("hide", "show", "restore").contains(action.action())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        store.change(actor, slug, action.action());
    }

    @GetMapping("/manage")
    Dashboard dashboard(HttpServletRequest request) {
        var actor = accounts.require(request);
        return new Dashboard(store.manage(actor), actor.owner() ? accounts.members(actor) : List.of());
    }

    @PatchMapping("/manage/users/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void changeMember(HttpServletRequest request, @PathVariable String id, @RequestBody Block change) {
        var actor = accounts.mutation(request);
        if (change.blocked() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        accounts.block(actor, id, change.blocked());
    }
}
