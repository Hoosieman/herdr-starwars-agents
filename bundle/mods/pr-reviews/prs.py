"""The pull requests waiting for my review, as JSON: { prs: [{ key, repo, number, title, author, url }], errors: [text] }.

  python3 -I prs.py '{ "azure": true, "github": ["owner/repo", ...] }'

azure: Azure DevOps PRs I am a reviewer on and haven't voted on (`az`, in its default organisation and project).
github: open PRs in those repos by someone else that nobody has approved and I haven't reviewed, or that ask for my
review (`gh`). Drafts never count. Read-only.
"""
import json, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote, urlsplit

NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def run(tool, *args):
    path = shutil.which(tool)
    if not path:
        raise RuntimeError(f"{tool} isn't installed")
    p = subprocess.run([path, *args], capture_output=True, timeout=45, creationflags=NO_WINDOW, stdin=subprocess.DEVNULL)
    if p.returncode:
        lines = p.stderr.decode("utf-8", "replace").strip().splitlines()
        raise RuntimeError(lines[-1][:160] if lines else f"{tool} stopped with code {p.returncode}")
    return p.stdout.decode("utf-8", "replace")


def azure():
    me = run("az", "account", "show", "--query", "user.name", "-o", "tsv").strip()
    out = []
    for p in json.loads(run("az", "repos", "pr", "list", "--status", "active", "--reviewer", me, "--top", "200", "-o", "json")):
        mine = [r for r in p.get("reviewers") or [] if (r.get("uniqueName") or "").lower() == me.lower()]
        if p.get("isDraft") or not mine or mine[0].get("vote"):
            continue
        repo, n = p["repository"], p["pullRequestId"]
        org = "/".join(urlsplit(p["url"]).path.split("/")[1:2])
        url = f"https://dev.azure.com/{org}/{quote(repo['project']['name'])}/_git/{quote(repo['name'])}/pullrequest/{n}"
        out.append({"key": f"azure/{repo['name']}#{n}", "repo": repo["name"], "number": n, "title": p["title"],
                    "author": p["createdBy"]["displayName"], "url": url})
    return out


def github(repo, me):
    fields = "number,title,url,author,isDraft,reviewDecision,reviewRequests,latestReviews"
    out = []
    for p in json.loads(run("gh", "pr", "list", "-R", repo, "--limit", "100", "--json", fields)):
        author = p["author"]
        if p["isDraft"] or author["login"] == me:
            continue
        asked = any(r.get("login") == me for r in p["reviewRequests"])
        reviewed = any(r["author"]["login"] == me for r in p["latestReviews"])
        approved = p["reviewDecision"] == "APPROVED" or any(r["state"] == "APPROVED" for r in p["latestReviews"])
        if not asked and (reviewed or approved):
            continue
        out.append({"key": f"github/{repo}#{p['number']}", "repo": repo.split("/")[-1], "number": p["number"],
                    "title": p["title"], "author": author.get("name") or author["login"], "url": p["url"]})
    return out


def main():
    cfg = json.loads(sys.argv[1])
    repos = cfg.get("github") or []
    prs, errors = [], []
    with ThreadPoolExecutor(8) as pool:
        jobs = [("Azure", pool.submit(azure))] if cfg.get("azure") else []
        if repos:
            try:
                me = run("gh", "api", "user", "--jq", ".login").strip()
                jobs += [(r, pool.submit(github, r, me)) for r in repos]
            except Exception as e:
                errors.append(f"GitHub: {e}")
        for name, job in jobs:
            try:
                prs += job.result()
            except Exception as e:
                errors.append(f"{name}: {e}")
    print(json.dumps({"prs": prs, "errors": errors}))


main()
