import SwiftUI

@main
struct MZActiveApp: App {
    @AppStorage("mzactive.language") private var language =
        Locale.current.language.languageCode?.identifier == "ar" ? "ar" : "en"

    var body: some Scene {
        WindowGroup {
            TabView {
                Directory(kind: .coach, language: language)
                    .tabItem { Label(copy("Coaches", "المدربون"), systemImage: "figure.run") }
                Directory(kind: .pacer, language: language)
                    .tabItem { Label(copy("Pacers", "مرافقو الجري"), systemImage: "timer") }
                IsakChat(language: language)
                    .tabItem { Label(copy("Isak", "إيساك"), systemImage: "bubble.left") }
                NavigationStack {
                    Form {
                        Picker(copy("Language", "اللغة"), selection: $language) {
                            Text("English").tag("en")
                            Text("العربية").tag("ar")
                        }
                        Link(copy("Privacy", "الخصوصية"), destination: URL(string: "https://mzactive.com/privacy.html")!)
                    }
                    .navigationTitle(copy("Settings", "الإعدادات"))
                }
                .tabItem { Label(copy("Settings", "الإعدادات"), systemImage: "gearshape") }
            }
            .tint(Color(red: 0.08, green: 0.34, blue: 0.31))
            .environment(\.layoutDirection, language == "ar" ? .rightToLeft : .leftToRight)
            .environment(\.locale, Locale(identifier: language))
        }
    }

    private func copy(_ en: String, _ ar: String) -> String { language == "ar" ? ar : en }
}

private enum DirectoryKind {
    case coach, pacer
    var endpoint: String { self == .coach ? "providers" : "pacers" }
    var page: String { self == .coach ? "coach.html" : "pacer-profile.html" }
    var booking: String { self == .coach ? "coaching" : "booking" }
}

private struct Profile: Decodable, Identifiable {
    let id: String
    let displayName: String
    let providerType: String?
    let city: String?
    let country: String?
    let bio: String?
    let specialties: [String]?
    let distances: [String]?

    var place: String { [city, country].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ", ") }
    var activities: String { (specialties ?? distances ?? []).joined(separator: " · ") }
}

private struct DirectoryResponse: Decodable {
    let providers: [Profile]?
    let pacers: [Profile]?
}

private struct ChatEntry: Codable, Identifiable {
    var id: UUID = UUID()
    let role: String
    let content: String
    enum CodingKeys: String, CodingKey { case role, content }
}

private struct ChatRequest: Encodable {
    let message: String
    let language: String
    let history: [ChatEntry]
}

private struct ChatResponse: Decodable {
    let answer: String
}

private enum API {
    static func request<Response: Decodable>(_ path: String, body: Data? = nil) async throws -> Response {
        let origin = URL(string: "https://mzactive-marketplace-api.mzactive5.workers.dev")!
        var request = URLRequest(url: origin.appendingPathComponent("api").appendingPathComponent(path))
        request.timeoutInterval = 15
        if let body {
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = body
        }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw URLError(.badServerResponse)
        }
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        return try decoder.decode(Response.self, from: data)
    }
}

private struct Directory: View {
    let kind: DirectoryKind
    let language: String
    @State private var profiles: [Profile] = []
    @State private var query = ""
    @State private var loading = true
    @State private var failed = false

    private var title: String {
        kind == .coach ? copy("Find a coach", "ابحث عن مدرّب") : copy("Find a pacer", "ابحث عن مرافق جري")
    }

    private var results: [Profile] {
        let search = query.trimmingCharacters(in: .whitespacesAndNewlines)
        return search.isEmpty ? profiles : profiles.filter {
            [$0.displayName, $0.place, $0.activities].contains { $0.localizedStandardContains(search) }
        }
    }

    var body: some View {
        NavigationStack {
            List(results) { profile in
                NavigationLink {
                    details(profile)
                } label: {
                    VStack(alignment: .leading, spacing: 5) {
                        Text(profile.displayName).font(.headline)
                        if !profile.place.isEmpty { Text(profile.place).foregroundStyle(.secondary) }
                        if !profile.activities.isEmpty { Text(profile.activities).font(.caption) }
                    }
                }
            }
            .searchable(text: $query, prompt: Text(copy("Name, location or sport", "الاسم أو المكان أو الرياضة")))
            .overlay {
                if loading {
                    ProgressView()
                } else if failed {
                    ContentUnavailableView {
                        Label(copy("Could not load profiles", "تعذّر تحميل الملفات"), systemImage: "wifi.slash")
                    } actions: {
                        Button(copy("Try again", "أعد المحاولة")) { Task { await load() } }
                    }
                } else if results.isEmpty {
                    ContentUnavailableView(copy("No profiles found", "لم نجد ملفات مطابقة"), systemImage: "magnifyingglass")
                }
            }
            .navigationTitle(title)
            .task { await load() }
            .refreshable { await load() }
        }
    }

    private func details(_ profile: Profile) -> some View {
        List {
            if !profile.place.isEmpty { Text(profile.place) }
            if !profile.activities.isEmpty { Text(profile.activities) }
            if let bio = profile.bio, !bio.isEmpty { Text(bio) }
            if let url = webURL(profile) {
                Link(copy("Request a booking", "أرسل طلب حجز"), destination: url)
            }
        }
        .navigationTitle(profile.displayName)
    }

    private func webURL(_ profile: Profile) -> URL? {
        var url = URLComponents(string: "https://mzactive.com/" + kind.page)
        url?.queryItems = [.init(name: "id", value: profile.id), .init(name: "contact", value: kind.booking)]
        return url?.url
    }

    @MainActor private func load() async {
        loading = true
        failed = false
        defer { loading = false }
        do {
            let response: DirectoryResponse = try await API.request(kind.endpoint)
            profiles = kind == .coach
                ? (response.providers ?? []).filter { ["coach", "bodybuilding_coach"].contains($0.providerType ?? "") }
                : response.pacers ?? []
        } catch {
            if !Task.isCancelled { failed = true }
        }
    }

    private func copy(_ en: String, _ ar: String) -> String { language == "ar" ? ar : en }
}

private struct IsakChat: View {
    let language: String
    @State private var draft = ""
    @State private var history: [ChatEntry] = []
    @State private var sending = false
    @State private var failed = false

    var body: some View {
        NavigationStack {
            VStack {
                ScrollViewReader { proxy in
                    List {
                        if history.isEmpty {
                            Text(copy("Ask Isak about training, coaches or pacers.", "اسأل إيساك عن التدريب أو المدربين أو مرافقي الجري."))
                        }
                        ForEach(history) { entry in
                            VStack(alignment: .leading, spacing: 5) {
                                Text(entry.role == "user" ? copy("You", "أنت") : copy("Isak", "إيساك"))
                                    .font(.caption.weight(.semibold))
                                Text(entry.content).textSelection(.enabled)
                            }
                            .id(entry.id)
                        }
                        if sending { ProgressView() }
                        if failed {
                            Text(copy("Isak is unavailable. Try again.", "إيساك غير متاح الآن. أعد المحاولة."))
                        }
                    }
                    .onChange(of: history.count) {
                        if let last = history.last { proxy.scrollTo(last.id, anchor: .bottom) }
                    }
                }
                HStack {
                    TextField(copy("Message Isak", "راسل إيساك"), text: $draft)
                        .textFieldStyle(.roundedBorder)
                        .onSubmit { Task { await send() } }
                    Button(copy("Send", "إرسال")) { Task { await send() } }
                        .disabled(sending || draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
                .padding()
            }
            .navigationTitle(copy("Isak", "إيساك"))
        }
    }

    @MainActor private func send() async {
        let message = String(draft.trimmingCharacters(in: .whitespacesAndNewlines).prefix(1000))
        guard !message.isEmpty, !sending else { return }
        sending = true
        failed = false
        defer { sending = false }
        let request = ChatRequest(message: message, language: language, history: Array(history.suffix(4)))
        draft = ""
        history.append(ChatEntry(role: "user", content: message))
        do {
            let response: ChatResponse = try await API.request("assistant/chat", body: JSONEncoder().encode(request))
            history.append(ChatEntry(role: "assistant", content: response.answer))
        } catch {
            history.removeLast()
            if draft.isEmpty { draft = message }
            failed = true
        }
    }

    private func copy(_ en: String, _ ar: String) -> String { language == "ar" ? ar : en }
}
