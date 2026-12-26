import { logoutAction } from "@/app/(main)/actions/logout";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";

export default function LogoutButton() {
  return (
    <form action={logoutAction}>
      <Button type="submit" className={buttonClasses({ variant: "secondary" })}>
        Logout
      </Button>
    </form>
  );
}
