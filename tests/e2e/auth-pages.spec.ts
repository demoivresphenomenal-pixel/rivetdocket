import {test,expect} from "@playwright/test";

test("login page renders accessible email and password fields",async({page})=>{
 await page.goto("/login");
 await expect(page.getByRole("heading",{name:"Sign in to your workspace"})).toBeVisible();
 await expect(page.getByLabel("Email address")).toBeVisible();
 await expect(page.getByLabel("Password")).toBeVisible();
 await expect(page.getByRole("link",{name:"Forgot password?"})).toHaveAttribute("href","/forgot-password");
});

test("registration page enforces a minimum password length",async({page})=>{
 await page.goto("/register");
 await expect(page.getByRole("heading",{name:"Create your account"})).toBeVisible();
 await expect(page.locator('input[name="password"]')).toHaveAttribute("minlength","10");
});

test("password recovery form is available",async({page})=>{
 await page.goto("/forgot-password");
 await expect(page.getByRole("heading",{name:"Reset your password"})).toBeVisible();
 await expect(page.getByLabel("Email address")).toBeVisible();
});
