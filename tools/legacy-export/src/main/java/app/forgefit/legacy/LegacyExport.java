package app.forgefit.legacy;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Reads a ForgeFit 1.x H2 database (data/forgefit.mv.db) read-only and writes one JSON file per account
 * in the same format as the 1.x "Export" button (schemaVersion 1). ForgeFit 2.0 imports these files.
 * Password hashes are never read.
 */
public final class LegacyExport {
    private LegacyExport() {}

    public static void main(String[] args) throws Exception {
        if (args.length != 2) {
            System.err.println("Usage: java -jar forgefit-legacy-export.jar <ForgeFit 1.x data folder> <output folder>");
            System.err.println("Example: java -jar forgefit-legacy-export.jar ./data ./forgefit-exports");
            System.err.println("Stop ForgeFit 1.x before running this, or the database file is locked.");
            System.exit(2);
        }
        List<Path> files = export(Path.of(args[0]), Path.of(args[1]));
        System.out.println("Wrote " + files.size() + " account file(s):");
        files.forEach(f -> System.out.println("  " + f.toAbsolutePath()));
        System.out.println("Open ForgeFit 2.0 > Settings > Import, and choose a file for each profile.");
    }

    public static List<Path> export(Path dataDir, Path outDir) throws SQLException, java.io.IOException {
        Path db = Files.isDirectory(dataDir) ? dataDir.resolve("forgefit.mv.db") : dataDir;
        if (!Files.exists(db)) throw new java.io.FileNotFoundException("No ForgeFit 1.x database at " + db.toAbsolutePath());
        String base = db.toAbsolutePath().toString().replaceFirst("\\.mv\\.db$", "");
        Files.createDirectories(outDir);
        List<Path> written = new ArrayList<>();
        try (Connection c = DriverManager.getConnection("jdbc:h2:file:" + base + ";ACCESS_MODE_DATA=r;IFEXISTS=TRUE", "sa", "")) {
            try (ResultSet users = c.createStatement().executeQuery(
                    "SELECT id, display_name, email, weekly_goal, target_weight, demo_loaded FROM app_user ORDER BY id")) {
                while (users.next()) {
                    long id = users.getLong("id");
                    Json j = new Json().open();
                    j.field("app").str("ForgeFit").field("schemaVersion").raw("1").field("exportedAt").str(Instant.now().toString());
                    j.field("user").open()
                        .field("id").raw(Long.toString(id))
                        .field("displayName").str(users.getString("display_name"))
                        .field("email").str(users.getString("email"))
                        .field("weeklyGoal").raw(Integer.toString(users.getInt("weekly_goal")))
                        .field("targetWeight").num(users.getBigDecimal("target_weight"))
                        .field("demoLoaded").raw(Boolean.toString(users.getBoolean("demo_loaded")))
                        .close();
                    plans(c, id, j.field("plans"));
                    sessions(c, id, j.field("sessions"));
                    weights(c, id, j.field("weights"));
                    exercises(c, j.field("exercises"));
                    j.close();
                    Path file = outDir.resolve("forgefit-1x-account-" + id + ".json");
                    Files.writeString(file, j.toString(), StandardCharsets.UTF_8);
                    written.add(file);
                }
            }
        }
        return written;
    }

    private static void plans(Connection c, long userId, Json j) throws SQLException {
        j.arr();
        try (PreparedStatement p = c.prepareStatement("SELECT id, name, focus, notes FROM workout_plan WHERE user_id=? ORDER BY id DESC")) {
            p.setLong(1, userId);
            try (ResultSet r = p.executeQuery()) {
                while (r.next()) {
                    j.open().field("id").raw(Long.toString(r.getLong("id"))).field("name").str(r.getString("name"))
                        .field("focus").str(r.getString("focus")).field("notes").str(r.getString("notes")).field("exercises").arr();
                    try (PreparedStatement e = c.prepareStatement(
                            "SELECT pe.exercise_id, e.name, e.muscle, pe.sets, pe.reps, pe.rest_seconds FROM plan_exercise pe JOIN exercise e ON e.id=pe.exercise_id WHERE plan_id=? ORDER BY position")) {
                        e.setLong(1, r.getLong("id"));
                        try (ResultSet x = e.executeQuery()) {
                            while (x.next()) j.open().field("exerciseId").raw(Long.toString(x.getLong(1))).field("name").str(x.getString(2))
                                .field("muscle").str(x.getString(3)).field("sets").raw(Integer.toString(x.getInt(4)))
                                .field("reps").raw(Integer.toString(x.getInt(5))).field("restSeconds").raw(Integer.toString(x.getInt(6))).close();
                        }
                    }
                    j.closeArr().close();
                }
            }
        }
        j.closeArr();
    }

    private static void sessions(Connection c, long userId, Json j) throws SQLException {
        j.arr();
        try (PreparedStatement p = c.prepareStatement(
                "SELECT id, name, completed_on, duration_minutes, notes FROM training_session WHERE user_id=? ORDER BY completed_on DESC, id DESC")) {
            p.setLong(1, userId);
            try (ResultSet r = p.executeQuery()) {
                while (r.next()) {
                    List<String[]> sets = new ArrayList<>();
                    BigDecimal volume = BigDecimal.ZERO;
                    try (PreparedStatement s = c.prepareStatement(
                            "SELECT s.exercise_id, e.name, s.reps, s.weight_kg FROM session_set s JOIN exercise e ON e.id=s.exercise_id WHERE session_id=? ORDER BY position")) {
                        s.setLong(1, r.getLong("id"));
                        try (ResultSet x = s.executeQuery()) {
                            while (x.next()) {
                                BigDecimal w = x.getBigDecimal(4);
                                volume = volume.add(w.multiply(BigDecimal.valueOf(x.getInt(3))));
                                sets.add(new String[] {Long.toString(x.getLong(1)), x.getString(2), Integer.toString(x.getInt(3)), plain(w)});
                            }
                        }
                    }
                    j.open().field("id").raw(Long.toString(r.getLong("id"))).field("name").str(r.getString("name"))
                        .field("completedOn").str(r.getDate("completed_on").toLocalDate().toString())
                        .field("durationMinutes").raw(Integer.toString(r.getInt("duration_minutes")))
                        .field("notes").str(r.getString("notes")).field("volume").raw(plain(volume)).field("sets").arr();
                    for (String[] s : sets) j.open().field("exerciseId").raw(s[0]).field("name").str(s[1]).field("reps").raw(s[2]).field("weightKg").raw(s[3]).close();
                    j.closeArr().close();
                }
            }
        }
        j.closeArr();
    }

    private static void weights(Connection c, long userId, Json j) throws SQLException {
        j.arr();
        try (PreparedStatement p = c.prepareStatement("SELECT id, measured_on, weight_kg FROM weight_entry WHERE user_id=? ORDER BY measured_on")) {
            p.setLong(1, userId);
            try (ResultSet r = p.executeQuery()) {
                while (r.next()) j.open().field("id").raw(Long.toString(r.getLong(1))).field("measuredOn").str(r.getDate(2).toLocalDate().toString())
                    .field("weightKg").raw(plain(r.getBigDecimal(3))).close();
            }
        }
        j.closeArr();
    }

    private static void exercises(Connection c, Json j) throws SQLException {
        j.arr();
        try (ResultSet r = c.createStatement().executeQuery("SELECT id, name, muscle, equipment, description FROM exercise ORDER BY name")) {
            while (r.next()) j.open().field("id").raw(Long.toString(r.getLong(1))).field("name").str(r.getString(2)).field("muscle").str(r.getString(3))
                .field("equipment").str(r.getString(4)).field("description").str(r.getString(5)).close();
        }
        j.closeArr();
    }

    private static String plain(BigDecimal value) {
        return value.signum() == 0 ? "0" : value.stripTrailingZeros().toPlainString();
    }

    /** Minimal JSON writer: enough for this fixed schema, no dependency. */
    private static final class Json {
        private final StringBuilder out = new StringBuilder();
        private boolean needComma;

        Json open() { sep(); out.append('{'); needComma = false; return this; }
        Json close() { out.append('}'); needComma = true; return this; }
        Json arr() { out.append('['); needComma = false; return this; }
        Json closeArr() { out.append(']'); needComma = true; return this; }
        Json field(String name) { sep(); quote(name); out.append(':'); needComma = false; return this; }
        Json raw(String value) { sep(); out.append(value); needComma = true; return this; }
        Json num(BigDecimal value) { return raw(value == null ? "null" : plain(value)); }
        Json str(String value) {
            sep();
            if (value == null) out.append("null"); else quote(value);
            needComma = true;
            return this;
        }
        private void sep() { if (needComma) out.append(','); }
        private void quote(String s) {
            out.append('"');
            for (int i = 0; i < s.length(); i++) {
                char ch = s.charAt(i);
                switch (ch) {
                    case '"' -> out.append("\\\"");
                    case '\\' -> out.append("\\\\");
                    case '\n' -> out.append("\\n");
                    case '\r' -> out.append("\\r");
                    case '\t' -> out.append("\\t");
                    default -> { if (ch < 0x20) out.append(String.format("\\u%04x", (int) ch)); else out.append(ch); }
                }
            }
            out.append('"');
        }
        @Override public String toString() { return out.toString(); }
    }
}
