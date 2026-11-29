package app.forgefit.legacy;

import static org.junit.jupiter.api.Assertions.*;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class LegacyExportTest {
    @TempDir Path temp;

    private Path fixtureDir() throws Exception {
        Path data = temp.resolve("data");
        Files.createDirectories(data);
        try (var in = getClass().getResourceAsStream("/forgefit-1x-fixture.mv.db")) {
            Files.copy(in, data.resolve("forgefit.mv.db"));
        }
        return data;
    }

    @Test void writesOneFilePerAccountWithAllRecords() throws Exception {
        Path out = temp.resolve("out");
        List<Path> files = LegacyExport.export(fixtureDir(), out);
        assertEquals(2, files.size());
        String demo = Files.readString(out.resolve("forgefit-1x-account-1.json"));
        assertTrue(demo.contains("\"schemaVersion\":1"));
        assertEquals(20, count(demo, "\"completedOn\""));
        assertEquals(8, count(demo, "\"measuredOn\""));
        assertEquals(3, count(demo, "\"focus\""));
    }

    @Test void neverExportsPasswordHashes() throws Exception {
        Path out = temp.resolve("out");
        LegacyExport.export(fixtureDir(), out);
        for (Path f : Files.list(out).toList()) {
            String text = Files.readString(f);
            assertFalse(text.contains("password"), f.toString());
            assertFalse(text.contains("$2a$"), f.toString());
        }
    }

    @Test void escapesTextExactly() throws Exception {
        Path out = temp.resolve("out");
        LegacyExport.export(fixtureDir(), out);
        String custom = Files.readString(out.resolve("forgefit-1x-account-2.json"));
        assertTrue(custom.contains("\"name\":\"Full <b>body</b>\""));
        assertTrue(custom.contains("\"notes\":\"Line one\\nLine two\""));
        assertTrue(custom.contains("\"weightKg\":120.5"));
    }

    private static int count(String text, String needle) {
        int n = 0, i = 0;
        while ((i = text.indexOf(needle, i)) >= 0) { n++; i += needle.length(); }
        return n;
    }
}
