extends Node

signal release_loaded(release: Dictionary)
signal request_failed(message: String)

const RELEASE_URL := "https://api.github.com/repos/f-31-efe/silvia-akilli-ekran/releases/latest"

func fetch_latest() -> Dictionary:
    var http := HTTPRequest.new()
    add_child(http)
    http.timeout = 20.0
    var error := http.request(RELEASE_URL, PackedStringArray(["Accept: application/vnd.github+json", "User-Agent: Silvia-Godot-Control"]))
    if error != OK:
        http.queue_free()
        var message := "GitHub'a bağlanılamadı. İnternet bağlantısını kontrol edip yeniden deneyin."
        request_failed.emit(message)
        return {"ok":false, "error":message}
    var response: Array = await http.request_completed
    http.queue_free()
    var code: int = int(response[1])
    var text := (response[3] as PackedByteArray).get_string_from_utf8()
    var parsed: Variant = JSON.parse_string(text) if not text.is_empty() else null
    if code < 200 or code >= 300 or not parsed is Dictionary:
        var message := "GitHub sürüm bilgisi alınamadı (HTTP %d). Daha sonra yeniden deneyin." % code
        request_failed.emit(message)
        return {"ok":false, "error":message}
    var release := {
        "tag_name": str(parsed.get("tag_name", "Bilinmiyor")),
        "name": str(parsed.get("name", parsed.get("tag_name", "Son yayın"))),
        "published_at": str(parsed.get("published_at", "")),
        "body": str(parsed.get("body", "Sürüm notu eklenmemiş.")),
        "html_url": str(parsed.get("html_url", "")),
        "draft": bool(parsed.get("draft", false)),
    }
    release_loaded.emit(release)
    return {"ok":true, "data":release}
