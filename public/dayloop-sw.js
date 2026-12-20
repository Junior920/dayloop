// AUTOMATIC UPDATES

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

// RECEIVE NOTIFICATIONS

self.addEventListener("push", (event) => {
  let data;

  try {
    data = event.data?.json();
  } catch {
    data = null;
  }

  const valid =
    /^[AB]\d{3,10}$/.test(data?.code) &&
    /^[0-9a-f-]{36}$/.test(data?.target) &&
    typeof data?.heading === "string";

  const options = {
    body: "You have a new update. Tap to open your account.",
    data: {
      path: "/account",
    },
  };

  // PERSONALISED NOTIFICATIONS

  if (valid) {
    const page = data.code.startsWith("A") ? "/queue" : "/bookings";

    options.body = data.code + " · " + data.heading;

    options.data.path = page + "#visit-" + data.target;
  }

  event.waitUntil(self.registration.showNotification("Dayloop", options));
});

// HANDLE NOTIFICATION CLICKS

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const path = event.notification.data?.path;

  const safe = /^\/(queue|bookings)#visit-[0-9a-f-]{36}$/.test(path);

  event.waitUntil(openPage(safe ? path : "/account"));
});

// OPEN THE CORRECT PAGE

async function openPage(path) {
  const url = new URL(path, self.location.origin).href;

  const tabs = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });

  const tab = tabs.find((item) => item.url === url);

  if (tab) return tab.focus();

  return self.clients.openWindow(url);
}
