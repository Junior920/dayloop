self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openAccount());
});

async function openAccount() {
  const url = new URL("/account", self.location.origin).href;

  const tabs = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });

  const account = tabs.find((tab) => tab.url === url);

  if (account) return account.focus();

  return self.clients.openWindow(url);
}

// RECEIVE BACKGROUND PUSH NOTIFICATIONS

self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("Dayloop", {
      body: "You have a new update. Tap to open your inbox.",
    }),
  );
});
