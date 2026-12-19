import { Link } from "@/dom/router";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import { SearchIcon } from "../components/ui/icons";
import { Div } from "@/dom/dom";

export default function NotFound() {
  return (
    <Div className="mx-auto max-w-xl py-16">
      <EmptyState
        icon={<SearchIcon className="h-6 w-6" />}
        title="Page not found"
        description="The page you're looking for doesn't exist or may have moved."
        action={
          <Link to="/">
            <Button>Back to home</Button>
          </Link>
        }
      />
    </Div>
  );
}
